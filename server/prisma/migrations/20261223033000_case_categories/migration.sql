-- Put each uncategorized asset into the case family named by its code.
UPDATE "Asset"
SET "assetType" = CASE
  WHEN coded.code ~ '^WPH' THEN 'WPH Cases'
  WHEN coded.code ~ '^API' THEN 'API Cases'
  WHEN coded.code ~ '^(EMATLINK|LINK)' THEN 'Link Cases'
  WHEN coded.code ~ '^EMT[A-Z]' THEN substring(coded.code from 4 for 1) || ' Cases'
  WHEN coded.code ~ '^[A-Z]{2,}' THEN substring(coded.code from '^[A-Z]+') || ' Cases'
  ELSE 'Other Cases'
END
FROM (
  SELECT
    id,
    upper(regexp_replace(coalesce(nullif(name, ''), "serialNumber", ''), '[^A-Za-z0-9]', '', 'g')) AS code
  FROM "Asset"
  WHERE "assetType" IS NULL OR btrim("assetType") = '' OR "assetType" = 'Uncategorized'
) AS coded
WHERE "Asset".id = coded.id;

INSERT INTO "AssetType" ("id", "siteId", "name", "sortOrder", "createdAt", "updatedAt")
SELECT
  'casetype_' || substr(md5("siteId" || ':' || "assetType"), 1, 24),
  "siteId",
  "assetType",
  CASE
    WHEN "assetType" ~ '^[A-Z] Cases$' THEN ascii(substring("assetType" from 1 for 1)) - ascii('A') + 1
    WHEN "assetType" = 'API Cases' THEN 40
    WHEN "assetType" = 'WPH Cases' THEN 41
    WHEN "assetType" = 'Link Cases' THEN 42
    WHEN "assetType" = 'Other Cases' THEN 900
    ELSE 100
  END,
  NOW(),
  NOW()
FROM (
  SELECT DISTINCT "siteId", "assetType"
  FROM "Asset"
  WHERE "assetType" IS NOT NULL AND "assetType" <> 'Uncategorized'
) AS families
WHERE NOT EXISTS (
  SELECT 1
  FROM "AssetType" existing
  WHERE existing."siteId" = families."siteId"
    AND existing."name" = families."assetType"
);
