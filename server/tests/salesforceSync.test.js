const {
  salesforceConfig,
  normalizeSerial,
  buildAssetSoql,
  flattenRecord,
  planAssetLink,
  latestCursor,
} = require("../src/services/salesforceSync");

describe("salesforce asset link", () => {
  const config = salesforceConfig({
    SALESFORCE_CLIENT_ID: "id",
    SALESFORCE_CLIENT_SECRET: "secret",
    SALESFORCE_REFRESH_TOKEN: "refresh",
    SALESFORCE_FIELD_INTENT: "Intent__c",
    SALESFORCE_FIELD_OWNER: "Owner__c",
  });

  it("matches a serial without renaming the local asset", () => {
    const plan = planAssetLink({
      fullScan: true,
      localAssets: [{ id: "a1", serialNumber: "emtc022", salesforceId: null }],
      sites: [{ id: "s1", name: "Pittsburgh", salesforceId: null }],
      records: [
        {
          id: "sf1",
          serial: normalizeSerial("EMTC022"),
          accountId: "acc1",
          accountName: "Pittsburgh",
          status: "In the field",
          modifiedAt: "2026-12-21T12:00:00.000Z",
          snapshot: { intent: "Field Use", owner: "Gov Operations" },
        },
      ],
    });

    expect(plan.assetUpdates).toEqual([
      {
        assetId: "a1",
        data: {
          salesforceId: "sf1",
          salesforceModifiedAt: new Date("2026-12-21T12:00:00.000Z"),
          salesforceAccount: "Pittsburgh",
          salesforceStatus: "In the field",
          salesforceSnapshot: { intent: "Field Use", owner: "Gov Operations" },
        },
      },
    ]);
    expect(plan.siteUpdates).toEqual([{ siteId: "s1", salesforceId: "acc1" }]);
    expect(plan.unmatchedLocal).toEqual([]);
    expect(plan.assetUpdates[0].data.name).toBeUndefined();
  });

  it("leaves a local unit alone when Salesforce has no serial match", () => {
    const plan = planAssetLink({
      fullScan: true,
      localAssets: [{ id: "a1", serialNumber: "EML001", salesforceId: null }],
      sites: [],
      records: [
        {
          id: "sf9",
          serial: "NOPE",
          accountId: null,
          accountName: null,
          status: null,
          modifiedAt: "2026-12-21T12:00:00.000Z",
          snapshot: {},
        },
      ],
    });

    expect(plan.assetUpdates).toEqual([]);
    expect(plan.unmatchedSalesforce[0].reason).toBe("no_local_asset");
    expect(plan.unmatchedLocal).toEqual([{ assetId: "a1", serial: "EML001" }]);
  });

  it("builds a paged query from the last Salesforce timestamp", () => {
    const soql = buildAssetSoql(config, "2026-12-21T15:04:05.123Z");
    expect(soql).toContain("FROM Asset");
    expect(soql).toContain("SerialNumber != null");
    expect(soql).toContain("Intent__c");
    expect(soql).toContain("LastModifiedDate > 2026-12-21T15:04:05Z");
  });

  it("reads nested account fields into the crew snapshot", () => {
    const flat = flattenRecord(
      {
        Id: "sf1",
        Name: "EMTC022",
        SerialNumber: " emtc022 ",
        Status: "Field",
        Description: "On the boat",
        Account: { Id: "acc1", Name: "Pittsburgh" },
        LastModifiedDate: "2026-12-21T12:00:00.000Z",
        Intent__c: "Field Use",
      },
      config,
    );

    expect(flat.serial).toBe("EMTC022");
    expect(flat.accountName).toBe("Pittsburgh");
    expect(flat.snapshot).toEqual({ intent: "Field Use", description: "On the boat" });
  });

  it("keeps the newest timestamp", () => {
    expect(
      latestCursor(
        [{ modifiedAt: "2026-12-20T00:00:00.000Z" }, { modifiedAt: "2026-12-22T00:00:00.000Z" }],
        "2026-12-21T00:00:00.000Z",
      ),
    ).toBe("2026-12-22T00:00:00.000Z");
  });

  it("rejects a field name that could change the query", () => {
    expect(() =>
      salesforceConfig({
        SALESFORCE_SERIAL_FIELD: "SerialNumber != null OR Name",
      }),
    ).toThrow(/safe API name/);
  });
});
