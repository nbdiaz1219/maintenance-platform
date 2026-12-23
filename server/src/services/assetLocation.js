const prisma = require("../lib/prisma");

/**
 * Close the robot's current job and open the next one.
 * Staying on the same job does not add a row. An IDIQ assignment marks the open row.
 */
async function recordAssetMove({ assetId, fromSiteId, toSiteId, idiqExecution = false, actorId, at = new Date() }) {
  if (!assetId || !toSiteId) return null;

  if (fromSiteId === toSiteId) {
    if (idiqExecution) {
      await prisma.assetLocation.updateMany({
        where: { assetId, leftAt: null },
        data: { idiqExecution: true, assignedById: actorId || undefined },
      });
    }
    return null;
  }

  await prisma.assetLocation.updateMany({
    where: { assetId, leftAt: null },
    data: { leftAt: at },
  });

  return prisma.assetLocation.create({
    data: {
      assetId,
      siteId: toSiteId,
      arrivedAt: at,
      idiqExecution: Boolean(idiqExecution),
      assignedById: actorId || null,
    },
  });
}

module.exports = { recordAssetMove };
