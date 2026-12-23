const { z } = require("zod");

const workOrderStatusSchema = z.enum([
  "OPEN",
  "IN_PROGRESS",
  "ON_HOLD",
  "COMPLETED",
  "CANCELLED",
]);

const workOrderPrioritySchema = z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]);

const assetConditionSchema = z.enum(["OPERATIONAL", "DEGRADED", "OFFLINE", "DECOMMISSIONED"]);

const createWorkOrderSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  status: workOrderStatusSchema.optional(),
  priority: workOrderPrioritySchema.optional(),
  siteId: z.string().min(1),
  assetId: z.string().min(1).optional(),
  assigneeId: z.string().min(1).optional(),
  dueAt: z.coerce.date().optional(),
});

const updateWorkOrderSchema = z
  .object({
    title: z.string().min(1).optional(),
    description: z.string().nullable().optional(),
    status: workOrderStatusSchema.optional(),
    priority: workOrderPrioritySchema.optional(),
    assetCondition: assetConditionSchema.optional(),
    siteId: z.string().min(1).optional(),
    assetId: z.string().min(1).nullable().optional(),
    assigneeId: z.string().min(1).nullable().optional(),
    dueAt: z.coerce.date().nullable().optional(),
    startedAt: z.coerce.date().nullable().optional(),
    completedAt: z.coerce.date().nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

const qaCommentSchema = z.object({
  operatorComment: z.string().trim().min(1).max(4000),
});

const qaSignOffSchema = z.object({
  note: z.string().trim().max(2000).optional(),
});

function requiresQaSignOff(priority) {
  return priority === "HIGH" || priority === "CRITICAL";
}

module.exports = {
  createWorkOrderSchema,
  updateWorkOrderSchema,
  qaCommentSchema,
  qaSignOffSchema,
  requiresQaSignOff,
};
