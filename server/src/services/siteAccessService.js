const prisma = require("../lib/prisma");

const NO_ACCESS_PLACEHOLDER = "__no_site_access__";

/**
 * @returns {Promise<string[]|null>}
 *   null  — unrestricted for any authenticated role
 *   []    — unauthenticated only
 */
async function getAccessibleSiteIds(user) {
  if (!user) {
    return [];
  }
  return null;
}

function buildSiteIdFilter(siteIds) {
  if (siteIds === null) {
    return {};
  }

  return {
    siteId: { in: siteIds.length > 0 ? siteIds : [NO_ACCESS_PLACEHOLDER] },
  };
}

function buildSiteRecordFilter(siteIds) {
  if (siteIds === null) {
    return {};
  }

  return {
    id: { in: siteIds.length > 0 ? siteIds : [NO_ACCESS_PLACEHOLDER] },
  };
}

async function assertSiteAccess(user, siteId) {
  if (!user) {
    throw Object.assign(new Error("Unauthorized"), {
      status: 401,
      message: "Authentication required",
    });
  }

  return;
}

async function setUserSiteAccess(userId, siteIds, actorId) {
  await prisma.$transaction(async (tx) => {
    await tx.siteAccess.deleteMany({ where: { userId } });

    if (siteIds.length > 0) {
      await tx.siteAccess.createMany({
        data: siteIds.map((siteId) => ({ userId, siteId })),
      });
    }
  });

  const { recordAudit } = require("./auditService");
  await recordAudit({
    action: "site_access.updated",
    entityType: "user",
    entityId: userId,
    actorId,
    metadata: { siteIds },
  });
}

module.exports = {
  getAccessibleSiteIds,
  buildSiteIdFilter,
  buildSiteRecordFilter,
  assertSiteAccess,
  setUserSiteAccess,
};
