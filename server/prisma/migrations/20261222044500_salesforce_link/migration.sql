-- Link sites and assets to Salesforce. Crew-facing fields stay beside the local record.
ALTER TABLE "Site" ADD COLUMN "salesforceId" TEXT;
CREATE UNIQUE INDEX "Site_salesforceId_key" ON "Site"("salesforceId");

ALTER TABLE "Asset" ADD COLUMN "salesforceId" TEXT;
ALTER TABLE "Asset" ADD COLUMN "salesforceModifiedAt" TIMESTAMP(3);
ALTER TABLE "Asset" ADD COLUMN "salesforceAccount" TEXT;
ALTER TABLE "Asset" ADD COLUMN "salesforceStatus" TEXT;
ALTER TABLE "Asset" ADD COLUMN "salesforceSnapshot" JSONB;
CREATE UNIQUE INDEX "Asset_salesforceId_key" ON "Asset"("salesforceId");

CREATE TABLE "IntegrationCursor" (
    "key" TEXT NOT NULL,
    "cursor" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "IntegrationCursor_pkey" PRIMARY KEY ("key")
);
