const FIELD_NAME = /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)?$/;
const CURSOR_KEY = "salesforce.assets";

function assertField(name, label) {
  if (!FIELD_NAME.test(name)) {
    throw new Error(`Salesforce field ${label} is not a safe API name`);
  }
  return name;
}

function optionalField(env, key) {
  const value = String(env[key] || "").trim();
  if (!value) return "";
  return assertField(value, key);
}

function salesforceConfig(env = process.env) {
  const clientId = String(env.SALESFORCE_CLIENT_ID || "").trim();
  const clientSecret = String(env.SALESFORCE_CLIENT_SECRET || "").trim();
  const refreshToken = String(env.SALESFORCE_REFRESH_TOKEN || "").trim();
  const clientCredentials = String(env.SALESFORCE_CLIENT_CREDENTIALS || "").trim() === "true";

  return {
    loginUrl: String(env.SALESFORCE_LOGIN_URL || "https://login.salesforce.com").replace(/\/$/, ""),
    clientId,
    clientSecret,
    refreshToken,
    clientCredentials,
    apiVersion: String(env.SALESFORCE_API_VERSION || "v62.0").trim(),
    objectName: assertField(String(env.SALESFORCE_ASSET_OBJECT || "Asset").trim(), "object"),
    serialField: assertField(String(env.SALESFORCE_SERIAL_FIELD || "SerialNumber").trim(), "serial"),
    modifiedField: assertField(String(env.SALESFORCE_MODIFIED_FIELD || "LastModifiedDate").trim(), "modified"),
    statusField: assertField(String(env.SALESFORCE_STATUS_FIELD || "Status").trim(), "status"),
    nameField: assertField(String(env.SALESFORCE_NAME_FIELD || "Name").trim(), "name"),
    descriptionField: assertField(String(env.SALESFORCE_DESCRIPTION_FIELD || "Description").trim(), "description"),
    accountIdField: assertField(String(env.SALESFORCE_ACCOUNT_ID_FIELD || "Account.Id").trim(), "account id"),
    accountNameField: assertField(String(env.SALESFORCE_ACCOUNT_NAME_FIELD || "Account.Name").trim(), "account name"),
    snapshotFields: {
      intent: optionalField(env, "SALESFORCE_FIELD_INTENT"),
      owner: optionalField(env, "SALESFORCE_FIELD_OWNER"),
      version: optionalField(env, "SALESFORCE_FIELD_VERSION"),
      inspection: optionalField(env, "SALESFORCE_FIELD_INSPECTION"),
      workOrder: optionalField(env, "SALESFORCE_FIELD_WORK_ORDER"),
    },
    configured: Boolean(clientId && clientSecret && (refreshToken || clientCredentials)),
  };
}

function normalizeSerial(value) {
  return String(value || "").trim().toUpperCase();
}

function normalizeName(value) {
  return String(value || "").trim().toLowerCase();
}

function soqlSelect(config) {
  const fields = [
    "Id",
    config.nameField,
    config.serialField,
    config.statusField,
    config.descriptionField,
    config.accountIdField,
    config.accountNameField,
    config.modifiedField,
    ...Object.values(config.snapshotFields).filter(Boolean),
  ];
  return [...new Set(fields)].join(", ");
}

function buildAssetSoql(config, cursor) {
  const where = [`${config.serialField} != null`];
  if (cursor) {
    const stamp = new Date(cursor);
    if (Number.isNaN(stamp.getTime())) throw new Error("Salesforce cursor is not a date");
    where.push(`${config.modifiedField} > ${stamp.toISOString().replace(/\.\d{3}Z$/, "Z")}`);
  }
  return `SELECT ${soqlSelect(config)} FROM ${config.objectName} WHERE ${where.join(" AND ")} ORDER BY ${config.modifiedField} ASC`;
}

function readPath(record, path) {
  return path.split(".").reduce((current, key) => (current == null ? undefined : current[key]), record);
}

function flattenRecord(record, config) {
  const snapshot = {};
  for (const [key, field] of Object.entries(config.snapshotFields)) {
    if (!field) continue;
    const value = readPath(record, field);
    if (value != null && String(value).trim()) snapshot[key] = String(value).trim();
  }
  const description = readPath(record, config.descriptionField);
  if (description != null && String(description).trim()) snapshot.description = String(description).trim();

  return {
    id: record.Id,
    serial: normalizeSerial(readPath(record, config.serialField)),
    accountId: readPath(record, config.accountIdField) || null,
    accountName: readPath(record, config.accountNameField) || null,
    status: readPath(record, config.statusField) || null,
    modifiedAt: readPath(record, config.modifiedField) || null,
    snapshot,
  };
}

function planAssetLink({ localAssets, sites, records, fullScan = false }) {
  const assetsBySerial = new Map();
  for (const asset of localAssets) {
    const serial = normalizeSerial(asset.serialNumber);
    if (!serial) continue;
    if (!assetsBySerial.has(serial)) assetsBySerial.set(serial, []);
    assetsBySerial.get(serial).push(asset);
  }

  const assetBySalesforceId = new Map(
    localAssets.filter((asset) => asset.salesforceId).map((asset) => [asset.salesforceId, asset]),
  );
  const siteByName = new Map();
  for (const site of sites) {
    const key = normalizeName(site.name);
    if (!siteByName.has(key)) siteByName.set(key, []);
    siteByName.get(key).push(site);
  }
  const siteBySalesforceId = new Map(
    sites.filter((site) => site.salesforceId).map((site) => [site.salesforceId, site]),
  );

  const assetUpdates = [];
  const siteUpdates = [];
  const unmatchedSalesforce = [];
  const conflicts = [];
  const seenSerials = new Set();

  for (const record of records) {
    if (!record.serial) {
      unmatchedSalesforce.push({ id: record.id, reason: "blank_serial" });
      continue;
    }
    seenSerials.add(record.serial);
    const matches = assetsBySerial.get(record.serial) || [];
    if (matches.length !== 1) {
      unmatchedSalesforce.push({
        id: record.id,
        serial: record.serial,
        reason: matches.length === 0 ? "no_local_asset" : "duplicate_serial",
      });
      continue;
    }

    const asset = matches[0];
    const existing = assetBySalesforceId.get(record.id);
    if (existing && existing.id !== asset.id) {
      conflicts.push({ salesforceId: record.id, serial: record.serial, assetId: asset.id });
      continue;
    }

    assetUpdates.push({
      assetId: asset.id,
      data: {
        salesforceId: record.id,
        salesforceModifiedAt: record.modifiedAt ? new Date(record.modifiedAt) : null,
        salesforceAccount: record.accountName || null,
        salesforceStatus: record.status || null,
        salesforceSnapshot: record.snapshot,
      },
    });

    if (record.accountId && record.accountName) {
      const named = siteByName.get(normalizeName(record.accountName)) || [];
      const holder = siteBySalesforceId.get(record.accountId);
      if (named.length === 1 && (!holder || holder.id === named[0].id)) {
        siteUpdates.push({ siteId: named[0].id, salesforceId: record.accountId });
        siteBySalesforceId.set(record.accountId, named[0]);
      }
    }
  }

  const unmatchedLocal = fullScan
    ? localAssets
        .filter((asset) => {
          const serial = normalizeSerial(asset.serialNumber);
          return serial && !seenSerials.has(serial) && !asset.salesforceId;
        })
        .map((asset) => ({ assetId: asset.id, serial: normalizeSerial(asset.serialNumber) }))
    : [];

  return { assetUpdates, siteUpdates, unmatchedSalesforce, unmatchedLocal, conflicts };
}

function latestCursor(records, previous) {
  let latest = previous ? new Date(previous).getTime() : 0;
  for (const record of records) {
    const stamp = new Date(record.modifiedAt).getTime();
    if (!Number.isNaN(stamp) && stamp > latest) latest = stamp;
  }
  return latest ? new Date(latest).toISOString() : previous || null;
}

async function fetchAllRecords(client, soql) {
  const records = [];
  let page = await client.query(soql);
  records.push(...(page.records || []));
  while (page.nextRecordsUrl) {
    page = await client.queryUrl(page.nextRecordsUrl);
    records.push(...(page.records || []));
  }
  return records;
}

async function pullSalesforce({ prisma, client, config } = {}) {
  const cfg = config || salesforceConfig();
  if (!cfg.configured) {
    return { ok: false, reason: "not_configured" };
  }

  const db = prisma || require("../lib/prisma");
  const sf = client || require("./salesforceClient").createSalesforceClient(cfg);
  const stored = await db.integrationCursor.findUnique({ where: { key: CURSOR_KEY } });
  const soql = buildAssetSoql(cfg, stored?.cursor || null);
  const remote = await fetchAllRecords(sf, soql);
  const flattened = remote.map((record) => flattenRecord(record, cfg));

  const [localAssets, sites] = await Promise.all([
    db.asset.findMany({
      select: { id: true, serialNumber: true, salesforceId: true },
    }),
    db.site.findMany({
      select: { id: true, name: true, salesforceId: true },
    }),
  ]);

  const plan = planAssetLink({
    localAssets,
    sites,
    records: flattened,
    fullScan: !stored?.cursor,
  });

  for (const update of plan.assetUpdates) {
    await db.asset.update({ where: { id: update.assetId }, data: update.data });
  }
  const sitesToLink = new Map(plan.siteUpdates.map((update) => [update.siteId, update.salesforceId]));
  for (const [siteId, salesforceId] of sitesToLink) {
    await db.site.update({ where: { id: siteId }, data: { salesforceId } });
  }

  const cursor = latestCursor(flattened, stored?.cursor || null);
  if (cursor) {
    await db.integrationCursor.upsert({
      where: { key: CURSOR_KEY },
      create: { key: CURSOR_KEY, cursor },
      update: { cursor },
    });
  }

  return {
    ok: true,
    linked: plan.assetUpdates.length,
    sites: sitesToLink.size,
    unmatchedSalesforce: plan.unmatchedSalesforce.length,
    unmatchedLocal: plan.unmatchedLocal.length,
    conflicts: plan.conflicts.length,
  };
}

function startSalesforceSchedule() {
  let cfg;
  try {
    cfg = salesforceConfig();
  } catch (error) {
    console.error("[salesforce]", error.message);
    return;
  }
  if (!cfg.configured || process.env.SALESFORCE_PULL_ENABLED === "false") return;

  const minutes = Math.max(5, Number(process.env.SALESFORCE_PULL_INTERVAL_MINUTES || 15) || 15);
  const run = () => {
    pullSalesforce({ config: cfg }).then(
      (result) => {
        if (result.ok) {
          console.log(
            `[salesforce] linked ${result.linked} assets, ${result.sites} sites, ${result.unmatchedSalesforce} unmatched in Salesforce`,
          );
        }
      },
      (error) => console.error("[salesforce] pull failed:", error.message),
    );
  };

  setTimeout(run, 20_000);
  setInterval(run, minutes * 60 * 1000);
  console.log(`[salesforce] pull scheduled every ${minutes} minutes`);
}

module.exports = {
  salesforceConfig,
  normalizeSerial,
  buildAssetSoql,
  flattenRecord,
  planAssetLink,
  latestCursor,
  pullSalesforce,
  startSalesforceSchedule,
};
