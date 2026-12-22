const { createWorkOrderWithCode } = require("./workOrderCode");

function greentagWorkOrderTitle(title) {
  const trimmed = String(title || "").trim() || "Field return";
  if (/^greentag/i.test(trimmed)) return trimmed;
  return `Greentagging: ${trimmed}`;
}

function greentagWorkOrderDescription({ assetName, summary }) {
  const lines = [
    "Opened when this A case was checked in.",
    "The Case A checklist on this work order is the job. Check off each step as you finish it.",
  ];
  if (assetName) lines.push(`Asset: ${assetName}`);
  const notes = String(summary || "").trim();
  if (notes) lines.push(`Notes from field: ${notes}`);
  return lines.join("\n");
}

async function createGreentagWorkOrder({ title, summary, asset, assigneeId, requesterId }) {
  return createWorkOrderWithCode({
    title: greentagWorkOrderTitle(title),
    description: greentagWorkOrderDescription({ assetName: asset?.name, summary }),
    status: "OPEN",
    priority: "MEDIUM",
    siteId: asset.siteId,
    assetId: asset.id,
    assigneeId: assigneeId || null,
    requesterId,
  });
}

module.exports = {
  greentagWorkOrderTitle,
  greentagWorkOrderDescription,
  createGreentagWorkOrder,
};
