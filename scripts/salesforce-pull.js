#!/usr/bin/env node
/**
 * Pull Salesforce equipment into the local asset records, matched by serial number.
 * Does not rename assets or rewrite field notes.
 */
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../server/.env") });

const { pullSalesforce, salesforceConfig } = require("../server/src/services/salesforceSync");

async function main() {
  const config = salesforceConfig();
  if (!config.configured) {
    console.error(
      "Salesforce is not configured. Set SALESFORCE_CLIENT_ID, SALESFORCE_CLIENT_SECRET, and SALESFORCE_REFRESH_TOKEN (or SALESFORCE_CLIENT_CREDENTIALS=true) in server/.env",
    );
    process.exit(1);
  }

  const result = await pullSalesforce({ config });
  console.log(
    `Linked ${result.linked} assets. Site links ${result.sites}. Unmatched in Salesforce ${result.unmatchedSalesforce}. Local units still unlinked ${result.unmatchedLocal}. Conflicts ${result.conflicts}.`,
  );
}

main()
  .catch((error) => {
    console.error(error.message || error);
    process.exit(1);
  })
  .finally(async () => {
    try {
      const prisma = require("../server/src/lib/prisma");
      await prisma.$disconnect();
    } catch {
      // ignore
    }
  });
