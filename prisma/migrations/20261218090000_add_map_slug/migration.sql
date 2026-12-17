-- AlterTable
ALTER TABLE "maps" ADD COLUMN "slug" TEXT;

-- Backfill
WITH base AS (
  SELECT
    "id",
    COALESCE(
      NULLIF(
        trim(BOTH '-' FROM regexp_replace(
          regexp_replace(lower(trim("title")), '[^a-z0-9[:space:]-]', '', 'g'),
          '[[:space:]-]+', '-', 'g'
        )),
        ''
      ),
      'mappa'
    ) AS "baseSlug",
    "createdAt"
  FROM "maps"
),
ranked AS (
  SELECT
    "id",
    "baseSlug",
    row_number() OVER (PARTITION BY "baseSlug" ORDER BY "createdAt", "id") AS "position"
  FROM base
)
UPDATE "maps"
SET "slug" = CASE
  WHEN ranked."position" = 1 THEN ranked."baseSlug"
  ELSE ranked."baseSlug" || '-' || ranked."position"
END
FROM ranked
WHERE ranked."id" = "maps"."id";

-- AlterTable
ALTER TABLE "maps" ALTER COLUMN "slug" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "maps_slug_key" ON "maps"("slug");
