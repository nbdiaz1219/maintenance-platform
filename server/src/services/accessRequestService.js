const prisma = require("../lib/prisma");
const { canManageRole, isSiteScopedRole } = require("../lib/permissions");
const { recordAudit } = require("./auditService");
const { notifyAccessRequestCreated, notifyAccountReady } = require("./notifyService");
const { accessError } = require("../lib/accessApiErrors");

const requestInclude = {
  requester: { select: { id: true, email: true, name: true, role: true, status: true } },
  reviewer: { select: { id: true, email: true, name: true, role: true } },
};

function serializeAccessRequest(request) {
  return {
    ...request,
    requestedSiteIds: Array.isArray(request.requestedSiteIds) ? request.requestedSiteIds : [],
  };
}

async function listAssignmentSites() {
  return prisma.site.findMany({
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
}

async function listAccessRequestQueue({ status } = {}) {
  const [requests, assignmentSites] = await Promise.all([
    listAccessRequests({ status }),
    listAssignmentSites(),
  ]);
  return {
    requests,
    assignmentSites,
    meta: {
      siteCount: assignmentSites.length,
      pendingCount: requests.filter((entry) => entry.status === "PENDING").length,
      autoAssignSitesWhenEmpty: false,
    },
  };
}

async function assertNoPendingRequest(requesterId) {
  const pending = await prisma.accessRequest.findFirst({
    where: { requesterId, status: "PENDING" },
  });

  if (pending) {
    throw accessError(409, "ALREADY_PENDING", "You already have a pending access request", {
      requestId: pending.id,
    });
  }
}

async function validateSiteIds(siteIds) {
  if (!siteIds?.length) return;

  const sites = await prisma.site.findMany({
    where: { id: { in: siteIds } },
    select: { id: true },
  });

  if (sites.length !== siteIds.length) {
    throw accessError(400, "INVALID_SITE_IDS", "One or more sites were not found", {
      requested: siteIds,
      found: sites.map((site) => site.id),
    });
  }
}

async function createAccessRequest(requester, data) {
  if (data.requestedRole === requester.role) {
    throw accessError(400, "ALREADY_HAS_ROLE", "You already have this role");
  }

  await assertNoPendingRequest(requester.id);
  await validateSiteIds(data.requestedSiteIds);

  const request = await prisma.accessRequest.create({
    data: {
      requesterId: requester.id,
      requestedRole: data.requestedRole,
      requestedSiteIds: isSiteScopedRole(data.requestedRole)
        ? data.requestedSiteIds?.length
          ? data.requestedSiteIds
          : []
        : null,
      reason: data.reason || null,
    },
    include: requestInclude,
  });

  await recordAudit({
    action: "access_request.created",
    entityType: "access_request",
    entityId: request.id,
    actorId: requester.id,
    metadata: {
      requestedRole: request.requestedRole,
      requestedSiteIds: request.requestedSiteIds,
      reason: request.reason,
    },
  });

  const serialized = serializeAccessRequest(request);
  void notifyAccessRequestCreated(serialized);
  return serialized;
}

async function listMyAccessRequests(requesterId) {
  const requests = await prisma.accessRequest.findMany({
    where: { requesterId },
    orderBy: { createdAt: "desc" },
    include: requestInclude,
  });

  return requests.map(serializeAccessRequest);
}

async function listAccessRequests({ status } = {}) {
  const requests = await prisma.accessRequest.findMany({
    where: status ? { status } : undefined,
    orderBy: { createdAt: "desc" },
    include: requestInclude,
  });

  return requests.map(serializeAccessRequest);
}

async function getAccessRequestById(id) {
  const request = await prisma.accessRequest.findUnique({
    where: { id },
    include: requestInclude,
  });

  return request ? serializeAccessRequest(request) : null;
}

async function cancelAccessRequest(requester, requestId) {
  const existing = await prisma.accessRequest.findUnique({ where: { id: requestId } });
  if (!existing) {
    throw accessError(404, "NOT_FOUND", "Access request not found");
  }
  if (existing.requesterId !== requester.id) {
    throw accessError(403, "FORBIDDEN", "Forbidden");
  }
  if (existing.status !== "PENDING") {
    throw accessError(400, "NOT_PENDING", "Only pending requests can be cancelled", {
      status: existing.status,
    });
  }

  const request = await prisma.accessRequest.update({
    where: { id: requestId },
    data: { status: "CANCELLED" },
    include: requestInclude,
  });

  await recordAudit({
    action: "access_request.cancelled",
    entityType: "access_request",
    entityId: request.id,
    actorId: requester.id,
  });

  return serializeAccessRequest(request);
}

async function resolveApprovalSiteIds(finalRole, requestedSiteIds, existing) {
  if (!isSiteScopedRole(finalRole)) return { siteIds: [], autoAssigned: false };

  const fromPayload = requestedSiteIds !== undefined;
  let siteIds = fromPayload
    ? requestedSiteIds || []
    : Array.isArray(existing.requestedSiteIds)
      ? existing.requestedSiteIds
      : [];

  if (siteIds.length > 0) {
    await validateSiteIds(siteIds);
    return { siteIds, autoAssigned: false };
  }
  return { siteIds: [], autoAssigned: false };
}

async function approveAccessRequest(reviewer, requestId, { reviewNote, requestedRole, requestedSiteIds } = {}) {
  const existing = await prisma.accessRequest.findUnique({
    where: { id: requestId },
    include: {
      requester: {
        select: { id: true, email: true, name: true, role: true, status: true },
      },
    },
  });

  if (!existing) {
    throw accessError(404, "NOT_FOUND", "Access request not found");
  }
  if (existing.status !== "PENDING") {
    throw accessError(400, "NOT_PENDING", "Only pending requests can be approved", {
      status: existing.status,
    });
  }

  const finalRole = requestedRole || existing.requestedRole;
  if (!canManageRole(reviewer.role, finalRole)) {
    throw accessError(403, "CANNOT_ASSIGN_ROLE", "Cannot assign this role", {
      reviewerRole: reviewer.role,
      requestedRole: finalRole,
    });
  }

  const { siteIds, autoAssigned } = await resolveApprovalSiteIds(finalRole, requestedSiteIds, existing);

  const reviewedAt = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: existing.requesterId },
      data: { role: finalRole, status: "ACTIVE" },
    });

    if (isSiteScopedRole(finalRole)) {
      await tx.siteAccess.deleteMany({ where: { userId: existing.requesterId } });
      if (siteIds.length > 0) {
        await tx.siteAccess.createMany({
          data: siteIds.map((siteId) => ({ userId: existing.requesterId, siteId })),
        });
      }
    } else {
      await tx.siteAccess.deleteMany({ where: { userId: existing.requesterId } });
    }

    await tx.accessRequest.update({
      where: { id: requestId },
      data: {
        status: "APPROVED",
        reviewerId: reviewer.id,
        reviewNote: reviewNote || null,
        reviewedAt,
        requestedSiteIds: isSiteScopedRole(finalRole) ? siteIds : null,
      },
    });
  });

  await recordAudit({
    action: "user.role.updated",
    entityType: "user",
    entityId: existing.requesterId,
    actorId: reviewer.id,
    metadata: {
      from: existing.requester.role,
      to: finalRole,
      email: existing.requester.email,
      via: "access_request",
      accessRequestId: existing.id,
    },
  });

  if (isSiteScopedRole(finalRole)) {
    await recordAudit({
      action: "site_access.updated",
      entityType: "user",
      entityId: existing.requesterId,
      actorId: reviewer.id,
      metadata: {
        siteIds,
        autoAssigned,
        via: "access_request",
        accessRequestId: existing.id,
      },
    });
  }

  if (existing.requester.status === "PENDING") {
    await recordAudit({
      action: "user.activated",
      entityType: "user",
      entityId: existing.requesterId,
      actorId: reviewer.id,
      metadata: {
        email: existing.requester.email,
        via: "access_request",
        accessRequestId: existing.id,
      },
    });
  }

  await recordAudit({
    action: "access_request.approved",
    entityType: "access_request",
    entityId: existing.id,
    actorId: reviewer.id,
    metadata: {
      requestedRole: finalRole,
      requestedSiteIds: siteIds,
      autoAssigned,
      reviewNote: reviewNote || null,
      activatedAccount: existing.requester.status !== "ACTIVE",
    },
  });

  void notifyAccountReady({
    email: existing.requester.email,
    name: existing.requester.name,
    role: finalRole,
    via: "access_approved",
  });

  const approved = await getAccessRequestById(requestId);
  return {
    ...approved,
    assignedSiteIds: siteIds,
    autoAssignedSites: autoAssigned,
  };
}

async function rejectAccessRequest(reviewer, requestId, reviewNote) {
  const existing = await prisma.accessRequest.findUnique({ where: { id: requestId } });
  if (!existing) {
    throw accessError(404, "NOT_FOUND", "Access request not found");
  }
  if (existing.status !== "PENDING") {
    throw accessError(400, "NOT_PENDING", "Only pending requests can be rejected", {
      status: existing.status,
    });
  }

  const request = await prisma.accessRequest.update({
    where: { id: requestId },
    data: {
      status: "REJECTED",
      reviewerId: reviewer.id,
      reviewNote: reviewNote || null,
      reviewedAt: new Date(),
    },
    include: requestInclude,
  });

  await recordAudit({
    action: "access_request.rejected",
    entityType: "access_request",
    entityId: request.id,
    actorId: reviewer.id,
    metadata: { reviewNote: reviewNote || null },
  });

  return serializeAccessRequest(request);
}

module.exports = {
  createAccessRequest,
  listMyAccessRequests,
  listAccessRequests,
  listAccessRequestQueue,
  listAssignmentSites,
  getAccessRequestById,
  cancelAccessRequest,
  approveAccessRequest,
  rejectAccessRequest,
  validateSiteIds,
};
