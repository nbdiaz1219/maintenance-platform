/** Family is the asset code with the unit number removed: EMTC022 → EMTC, EMAT-LINK-01 → EMAT-LINK. */
export function assetFamily(name) {
  const raw = String(name || "").trim();
  if (!raw) return "Uncategorized";
  const family = raw.replace(/[0-9].*$/, "").replace(/-+$/, "").trim();
  return family || raw;
}

export function groupAssets(assets) {
  const buckets = new Map();
  for (const asset of assets) {
    const family = assetFamily(asset.name);
    if (!buckets.has(family)) buckets.set(family, []);
    buckets.get(family).push(asset);
  }

  return [...buckets.entries()]
    .map(([family, items]) => ({
      family,
      assets: [...items].sort((a, b) => String(a.name).localeCompare(String(b.name))),
    }))
    .sort((a, b) => b.assets.length - a.assets.length || a.family.localeCompare(b.family));
}

export function assetSelectOptions(assets, blankLabel, { withSite = false } = {}) {
  const options = [];
  if (blankLabel !== undefined) options.push({ value: "", label: blankLabel });

  for (const group of groupAssets(assets)) {
    options.push({
      label: `${group.family} · ${group.assets.length}`,
      options: group.assets.map((asset) => ({
        value: asset.id,
        label: withSite && asset.site?.name ? `${asset.name} · ${asset.site.name}` : asset.name,
      })),
    });
  }

  return options;
}
