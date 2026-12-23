const express = require("express");
const prisma = require("../lib/prisma");
const validate = require("../middleware/validate");
const { greentaggingWrite, greentaggingDelete, greentaggingRead } = require("../middleware/routeGuards");
const {
  createGreenTagAssignmentSchema,
  updateGreenTagAssignmentSchema,
  createGreenTagCaseSchema,
  updateGreenTagCaseSchema,
  createChecklistItemSchema,
  updateChecklistItemSchema,
} = require("../schemas/greentagging");
const { recordAudit } = require("../services/auditService");
const {
  getAccessibleSiteIds,
  buildSiteIdFilter,
  assertSiteAccess,
} = require("../services/siteAccessService");
const {
  DEFAULT_GREEN_TAG_CASES,
  DEFAULT_GREEN_TAG_CHECKLIST,
  applyStatusCompletedAt,
  missingStandardCases,
  isCaseATitle,
  caseAChecklistItems,
  checklistForCases,
} = require("../services/greenTagDefaults");
const { createGreentagWorkOrder } = require("../services/greentagWorkOrder");
const { handleMulterUpload, publicUrlFor, deleteUploadedFile } = require("../lib/uploads");

const router = express.Router();

const assignmentInclude = {
  asset: {
    select: {
      id: true,
      name: true,
      serialNumber: true,
      siteId: true,
      site: { select: { id: true, name: true } },
    },
  },
  assignee: { select: { id: true, name: true, email: true, role: true } },
  workOrder: {
    select: {
      id: true,
      code: true,
      title: true,
      status: true,
      priority: true,
      operatorComment: true,
      qaSubmittedAt: true,
      qaSignedOffAt: true,
      completedAt: true,
      completedBy: { select: { id: true, name: true, email: true } },
      qaSignedOffBy: { select: { id: true, name: true, email: true } },
    },
  },
  cases: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
  checklistItems: {
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: {
      completedBy: { select: { id: true, name: true, email: true } },
      photos: {
        orderBy: { createdAt: "asc" },
        include: {
          uploadedBy: { select: { id: true, name: true, email: true } },
        },
      },
    },
  },
};

function buildGreenTagSiteFilter(siteIds) {
  const siteFilter = buildSiteIdFilter(siteIds);
  if (!siteFilter.siteId) return {};
  return { asset: siteFilter };
}

async function getAssignmentForUser(id, user) {
  const siteIds = await getAccessibleSiteIds(user);
  return prisma.greenTagAssignment.findFirst({
    where: { id, ...buildGreenTagSiteFilter(siteIds) },
    include: assignmentInclude,
  });
}

async function ensureCaseAWorkOrder(assignment, requesterId) {
  if (!assignment) return assignment;
  const hasCaseA = (assignment.cases || []).some((item) => isCaseATitle(item.title));
  if (!hasCaseA) return assignment;

  const wanted = caseAChecklistItems();
  const have = new Set((assignment.checklistItems || []).map((item) => item.label));
  const missing = wanted.filter((item) => !have.has(item.label));
  if (missing.length) {
    await prisma.greenTagChecklistItem.createMany({
      data: missing.map((item) => ({
        assignmentId: assignment.id,
        label: item.label,
        sortOrder: item.sortOrder,
      })),
    });
  }

  if (!assignment.workOrderId && assignment.asset?.siteId) {
    const workOrder = await createGreentagWorkOrder({
      title: assignment.title,
      summary: assignment.summary,
      asset: assignment.asset,
      assigneeId: assignment.assigneeId,
      requesterId,
    });
    await prisma.greenTagAssignment.updateMany({
      where: { id: assignment.id, workOrderId: null },
      data: { workOrderId: workOrder.id },
    });
  }

  return assignment;
}

async function assertActiveAssignee(assigneeId) {
  if (!assigneeId) return;
  const assignee = await prisma.user.findFirst({
    where: { id: assigneeId, status: "ACTIVE" },
    select: { id: true },
  });
  if (!assignee) {
    throw Object.assign(new Error("Assignee not found or inactive"), { status: 400 });
  }
}

function normalizeCases(cases) {
  const source = cases?.length ? cases : DEFAULT_GREEN_TAG_CASES;
  return source.map((item, index) => ({
    title: item.title.trim(),
    directions: item.directions?.trim() || null,
    sortOrder: item.sortOrder ?? index,
    status: item.status || "OPEN",
  }));
}

router.get("/", ...greentaggingRead, async (req, res, next) => {
  try {
    const siteIds = await getAccessibleSiteIds(req.user);
    const { assetId, status } = req.query;
    const siteId = String(req.query.siteId || "").trim();
    if (siteId) await assertSiteAccess(req.user, siteId);

    const access = buildGreenTagSiteFilter(siteIds);
    const assetClause = { ...(access.asset || {}) };
    if (siteId) assetClause.siteId = siteId;

    const assignments = await prisma.greenTagAssignment.findMany({
      where: {
        ...(Object.keys(assetClause).length ? { asset: assetClause } : {}),
        ...(assetId ? { assetId } : {}),
        ...(status ? { status } : {}),
      },
      include: assignmentInclude,
      orderBy: [{ updatedAt: "desc" }],
    });

    res.json(assignments);
  } catch (error) {
    next(error);
  }
});

router.post("/return-site", ...greentaggingWrite, async (req, res, next) => {
  try {
    const siteId = String(req.body?.siteId || "").trim();
    if (!siteId) return res.status(400).json({ error: "Choose the job" });

    const site = await prisma.site.findUnique({ where: { id: siteId } });
    if (!site) return res.status(400).json({ error: "Job not found" });
    await assertSiteAccess(req.user, site.id);

    const assets = await prisma.asset.findMany({
      where: { siteId: site.id },
      orderBy: { name: "asc" },
    });
    if (!assets.length) {
      return res.status(400).json({ error: `${site.name} has no units` });
    }

    const active = await prisma.greenTagAssignment.findMany({
      where: {
        assetId: { in: assets.map((asset) => asset.id) },
        status: { in: ["OPEN", "IN_PROGRESS", "ON_HOLD"] },
      },
      select: { assetId: true },
    });
    const alreadyOpen = new Set(active.map((item) => item.assetId));
    const cases = normalizeCases();
    const checklistItems = checklistForCases(cases);
    const opened = [];

    for (const asset of assets) {
      if (alreadyOpen.has(asset.id)) continue;
      const title = `Returned ${asset.name}`;
      const workOrder = await createGreentagWorkOrder({
        title,
        summary: `Returned with ${site.name}`,
        asset,
        assigneeId: null,
        requesterId: req.user.id,
      });
      const assignment = await prisma.greenTagAssignment.create({
        data: {
          title,
          summary: `Returned with ${site.name}`,
          assetId: asset.id,
          status: "OPEN",
          workOrderId: workOrder.id,
          cases: { create: cases },
          checklistItems: { create: checklistItems },
        },
        select: {
          id: true,
          asset: { select: { id: true, name: true } },
          workOrder: { select: { id: true, code: true } },
        },
      });
      await recordAudit({
        action: "greentagging.created",
        entityType: "greentagging",
        entityId: assignment.id,
        actorId: req.user.id,
        metadata: { assetId: asset.id, title, siteId: site.id, workOrderId: workOrder.id },
      });
      opened.push({
        id: assignment.id,
        assetName: assignment.asset.name,
        workOrderCode: assignment.workOrder?.code || null,
      });
    }

    await recordAudit({
      action: "greentagging.returned",
      entityType: "site",
      entityId: site.id,
      actorId: req.user.id,
      metadata: { siteName: site.name, opened: opened.length, alreadyOpen: alreadyOpen.size },
    });

    res.status(201).json({
      site: { id: site.id, name: site.name },
      opened: opened.length,
      alreadyOpen: alreadyOpen.size,
      total: assets.length,
      jobs: opened,
    });
  } catch (error) {
    if (error.status === 403) {
      return res.status(403).json({ error: "Forbidden", message: error.message });
    }
    if (error.status === 400) {
      return res.status(400).json({ error: error.message });
    }
    next(error);
  }
});

router.get("/:id", ...greentaggingRead, async (req, res, next) => {
  try {
    let assignment = await getAssignmentForUser(req.params.id, req.user);
    if (!assignment) return res.status(404).json({ error: "Greentagging assignment not found" });
    await ensureCaseAWorkOrder(assignment, req.user.id);
    assignment = await getAssignmentForUser(req.params.id, req.user);
    res.json(assignment);
  } catch (error) {
    next(error);
  }
});

router.post("/", ...greentaggingWrite, validate(createGreenTagAssignmentSchema), async (req, res, next) => {
  try {
    const asset = await prisma.asset.findUnique({ where: { id: req.validated.assetId } });
    if (!asset) return res.status(400).json({ error: "Asset not found" });
    await assertSiteAccess(req.user, asset.siteId);
    await assertActiveAssignee(req.validated.assigneeId);

    const cases = normalizeCases(req.validated.cases);
    const checklistItems = checklistForCases(cases);
    const status = req.validated.status || "OPEN";
    const assigneeId = req.validated.assigneeId || null;
    const opensCaseA = cases.some((item) => isCaseATitle(item.title));
    let workOrderId = null;
    if (opensCaseA) {
      const workOrder = await createGreentagWorkOrder({
        title: req.validated.title,
        summary: req.validated.summary,
        asset,
        assigneeId,
        requesterId: req.user.id,
      });
      workOrderId = workOrder.id;
    }

    const assignment = await prisma.greenTagAssignment.create({
      data: {
        title: req.validated.title,
        summary: req.validated.summary || null,
        instructions: req.validated.instructions || null,
        assetId: req.validated.assetId,
        assigneeId,
        status,
        dueAt: req.validated.dueAt || null,
        completedAt: status === "COMPLETED" ? new Date() : null,
        workOrderId,
        cases: { create: cases },
        checklistItems: { create: checklistItems },
      },
      include: assignmentInclude,
    });

    await recordAudit({
      action: "greentagging.created",
      entityType: "greentagging",
      entityId: assignment.id,
      actorId: req.user.id,
      metadata: { assetId: assignment.assetId, title: assignment.title, caseCount: cases.length },
    });

    res.status(201).json(assignment);
  } catch (error) {
    if (error.status === 403) {
      return res.status(403).json({ error: "Forbidden", message: error.message });
    }
    if (error.status === 400) {
      return res.status(400).json({ error: error.message });
    }
    next(error);
  }
});

router.patch("/:id", ...greentaggingWrite, validate(updateGreenTagAssignmentSchema), async (req, res, next) => {
  try {
    const existing = await getAssignmentForUser(req.params.id, req.user);
    if (!existing) return res.status(404).json({ error: "Greentagging assignment not found" });
    await assertSiteAccess(req.user, existing.asset.siteId);

    if (req.validated.assetId && req.validated.assetId !== existing.assetId) {
      const asset = await prisma.asset.findUnique({ where: { id: req.validated.assetId } });
      if (!asset) return res.status(400).json({ error: "Asset not found" });
      await assertSiteAccess(req.user, asset.siteId);
    }

    if (Object.prototype.hasOwnProperty.call(req.validated, "assigneeId")) {
      await assertActiveAssignee(req.validated.assigneeId);
    }

    const data = { ...req.validated };
    if (req.validated.status) {
      data.completedAt = applyStatusCompletedAt(existing.status, req.validated.status, existing.completedAt);
    }

    const assignment = await prisma.greenTagAssignment.update({
      where: { id: existing.id },
      data,
      include: assignmentInclude,
    });

    await recordAudit({
      action: "greentagging.updated",
      entityType: "greentagging",
      entityId: assignment.id,
      actorId: req.user.id,
      metadata: { changes: req.validated },
    });

    res.json(assignment);
  } catch (error) {
    if (error.status === 403) {
      return res.status(403).json({ error: "Forbidden", message: error.message });
    }
    if (error.status === 400) {
      return res.status(400).json({ error: error.message });
    }
    next(error);
  }
});

async function closeLinkedWorkOrder(assignment, userId) {
  const workOrderId = assignment.workOrderId || assignment.workOrder?.id;
  if (!workOrderId) return;

  const existing = await prisma.workOrder.findUnique({
    where: { id: workOrderId },
    include: {
      greenTagAssignment: {
        include: {
          cases: true,
          checklistItems: { select: { id: true, label: true, completedAt: true } },
        },
      },
    },
  });
  if (!existing || existing.status === "COMPLETED") return;

  const now = new Date();
  await prisma.workOrder.update({
    where: { id: existing.id },
    data: {
      status: "COMPLETED",
      completedAt: now,
      completedById: userId,
      startedAt: existing.startedAt || now,
    },
  });

  const steps = (existing.greenTagAssignment?.checklistItems || []).filter((item) =>
    /^Step \d+ · /.test(item.label),
  );
  const openSteps = steps.filter((item) => !item.completedAt);
  const caseIds = (existing.greenTagAssignment?.cases || [])
    .filter((item) => isCaseATitle(item.title))
    .map((item) => item.id);
  if (caseIds.length && openSteps.length === 0) {
    await prisma.greenTagCase.updateMany({
      where: { id: { in: caseIds }, status: { not: "COMPLETED" } },
      data: { status: "COMPLETED", completedAt: now },
    });
  }

  await recordAudit({
    action: "workorder.completed",
    entityType: "workorder",
    entityId: existing.id,
    actorId: userId,
    metadata: {
      code: existing.code,
      assetId: existing.assetId,
      assignmentId: assignment.id,
      checks: steps.length,
      openChecks: openSteps.length,
      completedAt: now.toISOString(),
    },
  });
}

async function reopenLinkedWorkOrder(assignment, userId) {
  const workOrderId = assignment.workOrderId || assignment.workOrder?.id;
  if (!workOrderId) return;

  const existing = await prisma.workOrder.findUnique({
    where: { id: workOrderId },
    include: { greenTagAssignment: { include: { cases: true } } },
  });
  if (!existing || existing.status !== "COMPLETED") return;

  await prisma.workOrder.update({
    where: { id: existing.id },
    data: {
      status: "OPEN",
      completedAt: null,
      completedById: null,
      qaSignedOffAt: null,
      qaSignedOffById: null,
      qaNote: null,
      qaSubmittedAt: null,
    },
  });

  const caseIds = (existing.greenTagAssignment?.cases || [])
    .filter((item) => isCaseATitle(item.title) && item.status === "COMPLETED")
    .map((item) => item.id);
  if (caseIds.length) {
    await prisma.greenTagCase.updateMany({
      where: { id: { in: caseIds } },
      data: { status: "IN_PROGRESS", completedAt: null },
    });
  }

  await recordAudit({
    action: "workorder.reopened",
    entityType: "workorder",
    entityId: existing.id,
    actorId: userId,
    metadata: { code: existing.code, previousStatus: existing.status },
  });
}

router.post("/:id/finish", ...greentaggingWrite, async (req, res, next) => {
  try {
    const existing = await getAssignmentForUser(req.params.id, req.user);
    if (!existing) return res.status(404).json({ error: "Greentagging assignment not found" });
    await assertSiteAccess(req.user, existing.asset.siteId);

    if (existing.status !== "COMPLETED") {
      await prisma.greenTagAssignment.update({
        where: { id: existing.id },
        data: { status: "COMPLETED", completedAt: new Date() },
      });
      await recordAudit({
        action: "greentagging.finished",
        entityType: "greentagging",
        entityId: existing.id,
        actorId: req.user.id,
        metadata: { title: existing.title, assetId: existing.assetId },
      });
    }

    await closeLinkedWorkOrder(existing, req.user.id);
    const assignment = await getAssignmentForUser(existing.id, req.user);
    res.json(assignment);
  } catch (error) {
    if (error.status === 403) {
      return res.status(403).json({ error: "Forbidden", message: error.message });
    }
    next(error);
  }
});

router.post("/:id/reopen", ...greentaggingWrite, async (req, res, next) => {
  try {
    const existing = await getAssignmentForUser(req.params.id, req.user);
    if (!existing) return res.status(404).json({ error: "Greentagging assignment not found" });
    await assertSiteAccess(req.user, existing.asset.siteId);

    if (existing.status !== "IN_PROGRESS") {
      await prisma.greenTagAssignment.update({
        where: { id: existing.id },
        data: { status: "IN_PROGRESS", completedAt: null },
      });
      await recordAudit({
        action: "greentagging.reopened",
        entityType: "greentagging",
        entityId: existing.id,
        actorId: req.user.id,
        metadata: { title: existing.title, previousStatus: existing.status },
      });
    }

    await reopenLinkedWorkOrder(existing, req.user.id);
    const assignment = await getAssignmentForUser(existing.id, req.user);
    res.json(assignment);
  } catch (error) {
    if (error.status === 403) {
      return res.status(403).json({ error: "Forbidden", message: error.message });
    }
    next(error);
  }
});

router.post("/:id/return", ...greentaggingWrite, async (req, res, next) => {
  try {
    const existing = await getAssignmentForUser(req.params.id, req.user);
    if (!existing) return res.status(404).json({ error: "Greentagging assignment not found" });
    await assertSiteAccess(req.user, existing.asset.siteId);

    const requestedAssetId = typeof req.body?.assetId === "string" ? req.body.assetId.trim() : "";
    const assetId = requestedAssetId || existing.assetId;
    const asset = await prisma.asset.findUnique({ where: { id: assetId } });
    if (!asset) return res.status(400).json({ error: "Asset not found" });
    await assertSiteAccess(req.user, asset.siteId);

    if (assetId !== existing.assetId) {
      await prisma.greenTagAssignment.update({
        where: { id: existing.id },
        data: { assetId },
      });
      if (existing.workOrderId) {
        await prisma.workOrder.update({
          where: { id: existing.workOrderId },
          data: { assetId, siteId: asset.siteId },
        });
      }
    }

    if (!existing.workOrderId) {
      const workOrder = await createGreentagWorkOrder({
        title: existing.title,
        summary: existing.summary,
        asset,
        assigneeId: existing.assigneeId,
        requesterId: req.user.id,
      });
      await prisma.greenTagAssignment.updateMany({
        where: { id: existing.id, workOrderId: null },
        data: { workOrderId: workOrder.id },
      });
      await recordAudit({
        action: "greentagging.returned",
        entityType: "greentagging",
        entityId: existing.id,
        actorId: req.user.id,
        metadata: { assetId, workOrderId: workOrder.id, code: workOrder.code },
      });
    } else if (assetId !== existing.assetId) {
      await recordAudit({
        action: "greentagging.returned",
        entityType: "greentagging",
        entityId: existing.id,
        actorId: req.user.id,
        metadata: { assetId, workOrderId: existing.workOrderId },
      });
    }

    const assignment = await getAssignmentForUser(existing.id, req.user);
    res.json(assignment);
  } catch (error) {
    if (error.status === 403) {
      return res.status(403).json({ error: "Forbidden", message: error.message });
    }
    if (error.status === 400) {
      return res.status(400).json({ error: error.message });
    }
    next(error);
  }
});

router.delete("/:id", ...greentaggingDelete, async (req, res, next) => {
  try {
    const existing = await getAssignmentForUser(req.params.id, req.user);
    if (!existing) return res.status(404).json({ error: "Greentagging assignment not found" });
    await assertSiteAccess(req.user, existing.asset.siteId);

    await prisma.greenTagAssignment.delete({ where: { id: existing.id } });

    await recordAudit({
      action: "greentagging.deleted",
      entityType: "greentagging",
      entityId: existing.id,
      actorId: req.user.id,
      metadata: { assetId: existing.assetId, title: existing.title },
    });

    res.status(204).send();
  } catch (error) {
    if (error.status === 403) {
      return res.status(403).json({ error: "Forbidden", message: error.message });
    }
    next(error);
  }
});

router.post(
  "/:id/cases",
  ...greentaggingWrite,
  validate(createGreenTagCaseSchema),
  async (req, res, next) => {
    try {
      const existing = await getAssignmentForUser(req.params.id, req.user);
      if (!existing) return res.status(404).json({ error: "Greentagging assignment not found" });
      await assertSiteAccess(req.user, existing.asset.siteId);

      const maxOrder = existing.cases.reduce((max, item) => Math.max(max, item.sortOrder), -1);
      const sortOrder = req.validated.sortOrder ?? maxOrder + 1;

      const created = await prisma.greenTagCase.create({
        data: {
          assignmentId: existing.id,
          title: req.validated.title,
          directions: req.validated.directions || null,
          sortOrder,
          status: req.validated.status || "OPEN",
        },
      });

      const assignment = await getAssignmentForUser(existing.id, req.user);

      await recordAudit({
        action: "greentagging.case.created",
        entityType: "greentagging-case",
        entityId: created.id,
        actorId: req.user.id,
        metadata: { assignmentId: existing.id, title: created.title },
      });

      res.status(201).json(assignment);
    } catch (error) {
      if (error.status === 403) {
        return res.status(403).json({ error: "Forbidden", message: error.message });
      }
      next(error);
    }
  },
);

router.post("/:id/cases/ensure-standard", ...greentaggingWrite, async (req, res, next) => {
  try {
    const existing = await getAssignmentForUser(req.params.id, req.user);
    if (!existing) return res.status(404).json({ error: "Greentagging assignment not found" });
    await assertSiteAccess(req.user, existing.asset.siteId);

    const missing = missingStandardCases(existing.cases || []);
    if (missing.length) {
      await prisma.greenTagCase.createMany({
        data: missing.map((item) => ({
          assignmentId: existing.id,
          title: item.title,
          directions: item.directions,
          sortOrder: item.sortOrder,
          status: "OPEN",
        })),
      });
    }

    const assignment = await getAssignmentForUser(existing.id, req.user);
    res.json(assignment);
  } catch (error) {
    if (error.status === 403) {
      return res.status(403).json({ error: "Forbidden", message: error.message });
    }
    next(error);
  }
});

router.patch(
  "/:id/cases/:caseId",
  ...greentaggingWrite,
  validate(updateGreenTagCaseSchema),
  async (req, res, next) => {
    try {
      const existing = await getAssignmentForUser(req.params.id, req.user);
      if (!existing) return res.status(404).json({ error: "Greentagging assignment not found" });
      await assertSiteAccess(req.user, existing.asset.siteId);

      const caseRow = existing.cases.find((item) => item.id === req.params.caseId);
      if (!caseRow) return res.status(404).json({ error: "Process case not found" });

      const data = { ...req.validated };
      if (req.validated.status) {
        data.completedAt = applyStatusCompletedAt(caseRow.status, req.validated.status, caseRow.completedAt);
      }

      await prisma.greenTagCase.update({
        where: { id: caseRow.id },
        data,
      });

      const assignment = await getAssignmentForUser(existing.id, req.user);

      await recordAudit({
        action: "greentagging.case.updated",
        entityType: "greentagging-case",
        entityId: caseRow.id,
        actorId: req.user.id,
        metadata: { assignmentId: existing.id, changes: req.validated },
      });

      res.json(assignment);
    } catch (error) {
      if (error.status === 403) {
        return res.status(403).json({ error: "Forbidden", message: error.message });
      }
      next(error);
    }
  },
);

router.delete("/:id/cases/:caseId", ...greentaggingDelete, async (req, res, next) => {
  try {
    const existing = await getAssignmentForUser(req.params.id, req.user);
    if (!existing) return res.status(404).json({ error: "Greentagging assignment not found" });
    await assertSiteAccess(req.user, existing.asset.siteId);

    const caseRow = existing.cases.find((item) => item.id === req.params.caseId);
    if (!caseRow) return res.status(404).json({ error: "Process case not found" });

    await prisma.greenTagCase.delete({ where: { id: caseRow.id } });

    const assignment = await getAssignmentForUser(existing.id, req.user);

    await recordAudit({
      action: "greentagging.case.deleted",
      entityType: "greentagging-case",
      entityId: caseRow.id,
      actorId: req.user.id,
      metadata: { assignmentId: existing.id, title: caseRow.title },
    });

    res.json(assignment);
  } catch (error) {
    if (error.status === 403) {
      return res.status(403).json({ error: "Forbidden", message: error.message });
    }
    next(error);
  }
});

router.post("/:id/checklist/seed", ...greentaggingWrite, async (req, res, next) => {
  try {
    const existing = await getAssignmentForUser(req.params.id, req.user);
    if (!existing) return res.status(404).json({ error: "Greentagging assignment not found" });
    await assertSiteAccess(req.user, existing.asset.siteId);

    if ((existing.checklistItems || []).length > 0) {
      return res.status(400).json({ error: "Checklist already has items" });
    }

    await prisma.greenTagChecklistItem.createMany({
      data: DEFAULT_GREEN_TAG_CHECKLIST.map((item) => ({
        assignmentId: existing.id,
        label: item.label,
        sortOrder: item.sortOrder,
      })),
    });

    const assignment = await getAssignmentForUser(existing.id, req.user);
    res.status(201).json(assignment);
  } catch (error) {
    if (error.status === 403) {
      return res.status(403).json({ error: "Forbidden", message: error.message });
    }
    next(error);
  }
});

router.post(
  "/:id/checklist",
  ...greentaggingWrite,
  validate(createChecklistItemSchema),
  async (req, res, next) => {
    try {
      const existing = await getAssignmentForUser(req.params.id, req.user);
      if (!existing) return res.status(404).json({ error: "Greentagging assignment not found" });
      await assertSiteAccess(req.user, existing.asset.siteId);

      const maxOrder = (existing.checklistItems || []).reduce(
        (max, item) => Math.max(max, item.sortOrder),
        -1,
      );

      await prisma.greenTagChecklistItem.create({
        data: {
          assignmentId: existing.id,
          label: req.validated.label,
          sortOrder: req.validated.sortOrder ?? maxOrder + 1,
        },
      });

      const assignment = await getAssignmentForUser(existing.id, req.user);

      await recordAudit({
        action: "greentagging.checklist.created",
        entityType: "greentagging-checklist",
        entityId: assignment.id,
        actorId: req.user.id,
        metadata: { assignmentId: existing.id, label: req.validated.label },
      });

      res.status(201).json(assignment);
    } catch (error) {
      if (error.status === 403) {
        return res.status(403).json({ error: "Forbidden", message: error.message });
      }
      next(error);
    }
  },
);

router.patch(
  "/:id/checklist/:itemId",
  ...greentaggingWrite,
  validate(updateChecklistItemSchema),
  async (req, res, next) => {
    try {
      const existing = await getAssignmentForUser(req.params.id, req.user);
      if (!existing) return res.status(404).json({ error: "Greentagging assignment not found" });
      await assertSiteAccess(req.user, existing.asset.siteId);

      const item = (existing.checklistItems || []).find((row) => row.id === req.params.itemId);
      if (!item) return res.status(404).json({ error: "Checklist item not found" });

      const data = {};
      if (req.validated.label !== undefined) data.label = req.validated.label;
      if (req.validated.sortOrder !== undefined) data.sortOrder = req.validated.sortOrder;
      if (req.validated.completed !== undefined) {
        if (req.validated.completed) {
          data.completedAt = item.completedAt || new Date();
          data.completedById = req.user.id;
        } else {
          data.completedAt = null;
          data.completedById = null;
        }
      }

      await prisma.greenTagChecklistItem.update({
        where: { id: item.id },
        data,
      });

      const assignment = await getAssignmentForUser(existing.id, req.user);

      await recordAudit({
        action: "greentagging.checklist.updated",
        entityType: "greentagging-checklist",
        entityId: item.id,
        actorId: req.user.id,
        metadata: { assignmentId: existing.id, changes: req.validated },
      });

      res.json(assignment);
    } catch (error) {
      if (error.status === 403) {
        return res.status(403).json({ error: "Forbidden", message: error.message });
      }
      next(error);
    }
  },
);

router.delete("/:id/checklist/:itemId", ...greentaggingWrite, async (req, res, next) => {
  try {
    const existing = await getAssignmentForUser(req.params.id, req.user);
    if (!existing) return res.status(404).json({ error: "Greentagging assignment not found" });
    await assertSiteAccess(req.user, existing.asset.siteId);

    const item = (existing.checklistItems || []).find((row) => row.id === req.params.itemId);
    if (!item) return res.status(404).json({ error: "Checklist item not found" });

    for (const photo of item.photos || []) {
      deleteUploadedFile(photo.filename);
    }

    await prisma.greenTagChecklistItem.delete({ where: { id: item.id } });

    const assignment = await getAssignmentForUser(existing.id, req.user);

    await recordAudit({
      action: "greentagging.checklist.deleted",
      entityType: "greentagging-checklist",
      entityId: item.id,
      actorId: req.user.id,
      metadata: { assignmentId: existing.id, label: item.label },
    });

    res.json(assignment);
  } catch (error) {
    if (error.status === 403) {
      return res.status(403).json({ error: "Forbidden", message: error.message });
    }
    next(error);
  }
});

router.post(
  "/:id/checklist/:itemId/photos",
  ...greentaggingWrite,
  handleMulterUpload,
  async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "Photo file is required" });
      }

      const existing = await getAssignmentForUser(req.params.id, req.user);
      if (!existing) {
        deleteUploadedFile(req.file.filename);
        return res.status(404).json({ error: "Greentagging assignment not found" });
      }
      await assertSiteAccess(req.user, existing.asset.siteId);

      const item = (existing.checklistItems || []).find((row) => row.id === req.params.itemId);
      if (!item) {
        deleteUploadedFile(req.file.filename);
        return res.status(404).json({ error: "Checklist item not found" });
      }

      await prisma.greenTagChecklistPhoto.create({
        data: {
          checklistItemId: item.id,
          url: publicUrlFor(req.file.filename),
          filename: req.file.filename,
          originalName: req.file.originalname || req.file.filename,
          mimeType: req.file.mimetype,
          sizeBytes: req.file.size,
          uploadedById: req.user.id,
        },
      });

      const assignment = await getAssignmentForUser(existing.id, req.user);

      await recordAudit({
        action: "greentagging.checklist.photo.created",
        entityType: "greentagging-photo",
        entityId: item.id,
        actorId: req.user.id,
        metadata: {
          assignmentId: existing.id,
          checklistItemId: item.id,
          filename: req.file.filename,
        },
      });

      res.status(201).json(assignment);
    } catch (error) {
      if (req.file?.filename) deleteUploadedFile(req.file.filename);
      if (error.status === 403) {
        return res.status(403).json({ error: "Forbidden", message: error.message });
      }
      next(error);
    }
  },
);

router.delete(
  "/:id/checklist/:itemId/photos/:photoId",
  ...greentaggingWrite,
  async (req, res, next) => {
    try {
      const existing = await getAssignmentForUser(req.params.id, req.user);
      if (!existing) return res.status(404).json({ error: "Greentagging assignment not found" });
      await assertSiteAccess(req.user, existing.asset.siteId);

      const item = (existing.checklistItems || []).find((row) => row.id === req.params.itemId);
      if (!item) return res.status(404).json({ error: "Checklist item not found" });

      const photo = (item.photos || []).find((row) => row.id === req.params.photoId);
      if (!photo) return res.status(404).json({ error: "Photo not found" });

      await prisma.greenTagChecklistPhoto.delete({ where: { id: photo.id } });
      deleteUploadedFile(photo.filename);

      const assignment = await getAssignmentForUser(existing.id, req.user);

      await recordAudit({
        action: "greentagging.checklist.photo.deleted",
        entityType: "greentagging-photo",
        entityId: photo.id,
        actorId: req.user.id,
        metadata: { assignmentId: existing.id, checklistItemId: item.id },
      });

      res.json(assignment);
    } catch (error) {
      if (error.status === 403) {
        return res.status(403).json({ error: "Forbidden", message: error.message });
      }
      next(error);
    }
  },
);

module.exports = router;
