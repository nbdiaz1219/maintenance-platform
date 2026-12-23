/**
 * Case family for an asset name or serial.
 * Keep the rules in sync with client/src/lib/caseCategory.js.
 */

function compactCode(value) {
  return String(value || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

function categoryFromCode(code) {
  if (!code) return null;
  if (code.startsWith("WPH")) return "WPH Cases";
  if (code.startsWith("API")) return "API Cases";
  if (code.startsWith("EMATLINK") || code.startsWith("LINK")) return "Link Cases";
  const emt = code.match(/^EMT([A-Z])/);
  if (emt) return `${emt[1]} Cases`;
  const prefix = code.match(/^([A-Z]{2,})/);
  if (prefix) return `${prefix[1]} Cases`;
  return null;
}

function inferCaseCategory(name, serialNumber) {
  for (const code of [compactCode(name), compactCode(serialNumber)]) {
    const category = categoryFromCode(code);
    if (category) return category;
  }
  return "Other Cases";
}

function designatedCategory(assetType, name, serialNumber) {
  const stored = String(assetType || "").trim();
  if (stored && stored.toLowerCase() !== "uncategorized") return stored;
  const inferred = inferCaseCategory(name, serialNumber);
  return inferred === "Other Cases" && !name && !serialNumber ? "Uncategorized" : inferred;
}

module.exports = {
  inferCaseCategory,
  designatedCategory,
};
