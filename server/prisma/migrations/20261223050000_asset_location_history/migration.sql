-- Job-to-job history for each robot. The open row (leftAt null) is the current job.
CREATE TABLE "AssetLocation" (
    "id" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "arrivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leftAt" TIMESTAMP(3),
    "idiqExecution" BOOLEAN NOT NULL DEFAULT false,
    "assignedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssetLocation_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AssetLocation_assetId_arrivedAt_idx" ON "AssetLocation"("assetId", "arrivedAt");
CREATE INDEX "AssetLocation_siteId_idx" ON "AssetLocation"("siteId");
CREATE INDEX "AssetLocation_assignedById_idx" ON "AssetLocation"("assignedById");

ALTER TABLE "AssetLocation" ADD CONSTRAINT "AssetLocation_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AssetLocation" ADD CONSTRAINT "AssetLocation_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AssetLocation" ADD CONSTRAINT "AssetLocation_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Start history at the job each robot is on now. Earlier moves were not stored.
INSERT INTO "AssetLocation" ("id", "assetId", "siteId", "arrivedAt", "idiqExecution", "createdAt")
SELECT 'loc_' || md5("id"), "id", "siteId", "createdAt", false, "createdAt"
FROM "Asset";
