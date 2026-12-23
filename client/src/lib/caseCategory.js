/**
 * Case family for an asset name or serial.
 * Keep the rules in sync with server/src/services/caseCategory.js.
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

export function inferCaseCategory(name, serialNumber) {
  for (const code of [compactCode(name), compactCode(serialNumber)]) {
    const category = categoryFromCode(code);
    if (category) return category;
  }
  return "Other Cases";
}

export function displayCategory(asset) {
  const stored = String(asset?.assetType || "").trim();
  if (stored && stored.toLowerCase() !== "uncategorized") return stored;
  if (!asset?.name && !asset?.serialNumber) return "Uncategorized";
  return inferCaseCategory(asset?.name, asset?.serialNumber);
}

export function categoryRank(name) {
  const letter = String(name || "").match(/^([A-Z]) Cases$/);
  if (letter) return letter[1].charCodeAt(0) - 64;
  if (name === "API Cases") return 40;
  if (name === "WPH Cases") return 41;
  if (name === "Link Cases") return 42;
  if (name === "Other Cases") return 900;
  if (name === "Uncategorized") return 950;
  return 100;
}
