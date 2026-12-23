const express = require("express");
const prisma = require("../lib/prisma");
const validate = require("../middleware/validate");
const { workOrdersCreate, workOrdersUpdate, workOrdersDelete, workOrdersRead, workOrdersAssign } = require("../middleware/routeGuards");
const { createWorkOrderSchema, updateWorkOrderSchema } = require("../schemas/workOrder");
const { createWorkOrderWithCode } = require("../services/workOrderCode");
const { applyStatusTimestamps } = require("../services/workOrderStatus");
const { canEditWorkOrder, filterWorkOrderUpdate } = require("../services/workOrderAccess");
const { recordAudit } = require("../services/auditService");
const { notifyWorkOrderAssigned } = require("../services/notifyService");
const { getAccessibleSiteIds, buildSiteIdFilter, assertSiteAccess } = require("../services/siteAccessService");
const { hasPermission } = require("../lib/permissions");
const { USER_PUBLIC_SELECT } = require("../lib/userSelect");
const { isCaseATitle } = require("../services/greenTagDefaults");

const router = express.Router();

const workOrderUserInclude = { select: USER_PUBLIC_SELECT };

const workOrderDetailInclude = {
  asset: true,
  assignee: workOrderUserInclude,
  requester: workOrderUserInclude,
  completedBy: workOrderUserInclude,
  site: true,
  notes: true,
  timeEntries: {
    include: { user: workOrderUserInclude },
    orderBy: [{ workDate: "desc" }, { createdAt: "desc" }],
  },
  greenTagAssignment: {
    select: {
      id: true,
      title: true,
      status: true,
      checklistItems: {
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        select: { id: true, label: true, sortOrder: true, completedAt: true },
      },
    },
  },
};

async function findVisibleWorkOrder(user, id) {
  const siteIds = await getAccessibleSiteIds(user);
  return prisma.workOrder.findFirst({
    where: { id, ...buildSiteIdFilter(siteIds) },
    include: workOrderDetailInclude,
  });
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
router.get("/", ...workOrdersRead, async (req, res, next) => {
  try {
    const siteIds = await getAccessibleSiteIds(req.user);
    const orders = await prisma.workOrder.findMany({
      where: buildSiteIdFilter(siteIds),
      include: {
        asset: true,
        assignee: workOrderUserInclude,
        requester: workOrderUserInclude,
        completedBy: workOrderUserInclude,
        site: true,
        notes: true,
        timeEntries: { include: { user: workOrderUserInclude } },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json(orders);
  } catch (error) {
    next(error);
  }
});

router.get("/:id", ...workOrdersRead, async (req, res, next) => {
  try {
    const order = await findVisibleWorkOrder(req.user, req.params.id);
    if (!order) return res.status(404).json({ error: "Work order not found" });
    res.json(order);
  } catch (error) {
    next(error);
  }
});

router.post("/", ...workOrdersCreate, validate(createWorkOrderSchema), async (req, res, next) => {
  try {
    await assertSiteAccess(req.user, req.validated.siteId);

    const payload = { ...req.validated, requesterId: req.user.id };
    if (!hasPermission(req.user.role, "workorders:assign")) {
      delete payload.assigneeId;
    } else {
      await assertActiveAssignee(payload.assigneeId);
    }

    const workOrder = await createWorkOrderWithCode(payload);

    await recordAudit({
      action: "workorder.created",
      entityType: "workorder",
      entityId: workOrder.id,
      actorId: req.user.id,
      metadata: { code: workOrder.code, siteId: workOrder.siteId, assigneeId: workOrder.assigneeId || null },
    });

    if (workOrder.assigneeId) {
      void notifyWorkOrderAssigned({
        workOrderId: workOrder.id,
        assigneeId: workOrder.assigneeId,
        actorId: req.user.id,
      });
    }

    res.status(201).json(workOrder);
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

router.post("/:id/complete", ...workOrdersUpdate, async (req, res, next) => {
  try {
    const existing = await prisma.workOrder.findUnique({
      where: { id: req.params.id },
      include: {
        greenTagAssignment: {
          include: {
            cases: true,
            checklistItems: { select: { id: true, label: true, completedAt: true } },
          },
        },
      },
    });
    if (!existing) return res.status(404).json({ error: "Work order not found" });
    await assertSiteAccess(req.user, existing.siteId);

    const greentag = Boolean(existing.greenTagAssignment);
    const allowed =
      canEditWorkOrder(req.user, existing) ||
      req.user.role === "OPERATOR" ||
      (greentag && hasPermission(req.user.role, "greentagging:write"));
    if (!allowed) {
      return res.status(403).json({ error: "Forbidden", message: "You cannot close this work order" });
    }

    if (existing.status === "COMPLETED") {
      const order = await findVisibleWorkOrder(req.user, existing.id);
      return res.json(order);
    }

    const steps = (existing.greenTagAssignment?.checklistItems || []).filter((item) =>
      /^Step \d+ · /.test(item.label),
    );
    const openSteps = steps.filter((item) => !item.completedAt);

    if (existing.status !== "COMPLETED") {
      const now = new Date();
      await prisma.workOrder.update({
        where: { id: existing.id },
        data: {
          status: "COMPLETED",
          completedAt: now,
          completedById: req.user.id,
          startedAt: existing.startedAt || now,
        },
      });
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
        actorId: req.user.id,
        metadata: {
          code: existing.code,
          assetId: existing.assetId,
          assignmentId: existing.greenTagAssignment?.id || null,
          checks: steps.length,
          openChecks: openSteps.length,
          completedAt: now.toISOString(),
        },
      });
    }

    const order = await findVisibleWorkOrder(req.user, existing.id);
    res.json(order);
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

router.post("/:id/reopen", ...workOrdersUpdate, async (req, res, next) => {
  try {
    const existing = await prisma.workOrder.findUnique({
      where: { id: req.params.id },
      include: { greenTagAssignment: { include: { cases: true } } },
    });
    if (!existing) return res.status(404).json({ error: "Work order not found" });
    await assertSiteAccess(req.user, existing.siteId);

    const greentag = Boolean(existing.greenTagAssignment);
    const allowed =
      canEditWorkOrder(req.user, existing) ||
      req.user.role === "OPERATOR" ||
      (greentag && hasPermission(req.user.role, "greentagging:write"));
    if (!allowed) {
      return res.status(403).json({ error: "Forbidden", message: "You cannot open this work order" });
    }

    if (existing.status !== "OPEN") {
      await prisma.workOrder.update({
        where: { id: existing.id },
        data: { status: "OPEN", completedAt: null, completedById: null },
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
        actorId: req.user.id,
        metadata: { code: existing.code, previousStatus: existing.status },
      });
    }

    const order = await findVisibleWorkOrder(req.user, existing.id);
    res.json(order);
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

router.patch("/:id", ...workOrdersUpdate, validate(updateWorkOrderSchema), async (req, res, next) => {
  try {
    const existing = await prisma.workOrder.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ error: "Work order not found" });

    await assertSiteAccess(req.user, existing.siteId);

    if (!canEditWorkOrder(req.user, existing)) {
      return res.status(403).json({ error: "Forbidden", message: "You cannot edit this work order" });
    }

    const filtered = filterWorkOrderUpdate(req.user, req.validated);
    if (Object.keys(filtered).length === 0) {
      return res.status(400).json({ error: "No allowed fields to update for your role" });
    }

    if (filtered.siteId) {
      await assertSiteAccess(req.user, filtered.siteId);
    }
    if (Object.prototype.hasOwnProperty.call(filtered, "assigneeId") && filtered.assigneeId) {
      await assertActiveAssignee(filtered.assigneeId);
    }

    const data = applyStatusTimestamps(existing, filtered);
    if (data.status === "COMPLETED" && existing.status !== "COMPLETED" && !existing.completedById) {
      data.completedById = req.user.id;
    }
    await prisma.workOrder.update({
      where: { id: req.params.id },
      data,
    });
    const workOrder = await findVisibleWorkOrder(req.user, req.params.id);

    await recordAudit({
      action: data.status === "COMPLETED" && existing.status !== "COMPLETED" ? "workorder.completed" : "workorder.updated",
      entityType: "workorder",
      entityId: workOrder.id,
      actorId: req.user.id,
      metadata: filtered,
    });

    if (data.assigneeId && data.assigneeId !== existing.assigneeId) {
      void notifyWorkOrderAssigned({
        workOrderId: workOrder.id,
        assigneeId: data.assigneeId,
        actorId: req.user.id,
      });
    }

    res.json(workOrder);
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

router.delete("/:id", ...workOrdersDelete, async (req, res, next) => {
  try {
    const existing = await prisma.workOrder.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ error: "Record not found" });

    await assertSiteAccess(req.user, existing.siteId);

    await prisma.workOrder.delete({ where: { id: req.params.id } });

    await recordAudit({
      action: "workorder.deleted",
      entityType: "workorder",
      entityId: req.params.id,
      actorId: req.user.id,
      metadata: { code: existing.code },
    });

    res.status(204).send();
  } catch (error) {
    if (error.status === 403) {
      return res.status(403).json({ error: "Forbidden", message: error.message });
    }
    next(error);
  }
});

module.exports = router;
