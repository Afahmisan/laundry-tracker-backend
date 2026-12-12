-- AlterEnum
ALTER TYPE "OrderStatus" ADD VALUE 'DIKEMAS' BEFORE 'SELESAI';

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "needsPacking" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "needsIron" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "needsPacking" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "needsWash" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "status" "OrderStatus" NOT NULL DEFAULT 'DITERIMA';

-- AlterTable
ALTER TABLE "Service" ADD COLUMN     "needsPacking" BOOLEAN NOT NULL DEFAULT false;

-- Data: layanan yang tidak disetrika tapi perlu dikemas tersendiri.
UPDATE "Service" SET "needsPacking" = true
WHERE "needsIron" = false AND ("name" LIKE 'Karpet%' OR "name" IN ('Boneka', 'Sepatu'));

-- Data: item lama mewarisi penanda layanan dan status notanya.
UPDATE "OrderItem" oi SET
  "needsWash" = s."needsWash",
  "needsIron" = s."needsIron",
  "needsPacking" = s."needsPacking" AND NOT s."needsIron",
  "status" = CASE WHEN o."status" IN ('DIAMBIL', 'DIANTAR') THEN 'SELESAI'::"OrderStatus" ELSE o."status" END
FROM "Service" s, "Order" o
WHERE s."id" = oi."serviceId" AND o."id" = oi."orderId";

UPDATE "Order" o SET "needsPacking" = EXISTS (
  SELECT 1 FROM "OrderItem" oi WHERE oi."orderId" = o."id" AND oi."needsPacking"
);
