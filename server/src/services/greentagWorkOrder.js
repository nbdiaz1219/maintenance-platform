const prisma = require("../lib/prisma");
const { createWorkOrderWithCode } = require("./workOrderCode");

const MAX_RETRIES = 3;

function greentagWorkOrderTitle(title) {
  const trimmed = String(title || "").trim() || "Field return";
  if (/^greentag/i.test(trimmed)) return trimmed;
  return `Greentagging: ${trimmed}`;
}

function greentagWorkOrderDescription({ assetName, summary, instructions }) {
  const lines = ["Opened automatically when this asset was logged as returned from the field."];
  if (assetName) lines.push(`Asset: ${assetName}`);
  const notes = String(summary || "").trim();
  const extra = String(instructions || "").trim();
  if (notes) lines.push(`Notes from field: ${notes}`);
  if (extra) lines.push(`Extra notes: ${extra}`);
  return lines.join("\n");
}

function greentagWorkOrderPayload({ title, summary, instructions, asset, assigneeId, requesterId }) {
  return {
    title: greentagWorkOrderTitle(title),
    description: greentagWorkOrderDescription({
      assetName: asset?.name,
      summary,
      instructions,
    }),
    status: "OPEN",
    priority: "MEDIUM",
    siteId: asset.siteId,
    assetId: asset.id,
    assigneeId: assigneeId || null,
    requesterId,
  };
}

async function createGreentagWorkOrder(input, db) {
  return createWorkOrderWithCode(greentagWorkOrderPayload(input), db);
}

/** Create the linked work order when a synced assignment arrives without one. */
async function ensureGreentagWorkOrder({ assignmentId, requesterId }) {
  const existing = await prisma.greenTagAssignment.findUnique({
    where: { id: assignmentId },
    select: { id: true, workOrderId: true },
  });
  if (!existing || existing.workOrderId) return existing;

  let lastError;
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        const assignment = await tx.greenTagAssignment.findUnique({
          where: { id: assignmentId },
          include: { asset: { select: { id: true, name: true, siteId: true } } },
        });
        if (!assignment || assignment.workOrderId || !assignment.asset) return assignment;

        const workOrder = await createGreentagWorkOrder(
          {
            title: assignment.title,
            summary: assignment.summary,
            instructions: assignment.instructions,
            asset: assignment.asset,
            assigneeId: assignment.assigneeId,
            requesterId,
          },
          tx,
        );

        const linked = await tx.greenTagAssignment.updateMany({
          where: { id: assignment.id, workOrderId: null },
          data: { workOrderId: workOrder.id },
        });
        if (linked.count === 0) {
          await tx.workOrder.delete({ where: { id: workOrder.id } });
        }

        return tx.greenTagAssignment.findUnique({ where: { id: assignment.id } });
      });
    } catch (error) {
      lastError = error;
      if (error.code === "P2002" && attempt < MAX_RETRIES - 1) continue;
      throw error;
    }
  }

  throw lastError;
}

module.exports = {
  greentagWorkOrderTitle,
  greentagWorkOrderDescription,
  createGreentagWorkOrder,
  ensureGreentagWorkOrder,
};
