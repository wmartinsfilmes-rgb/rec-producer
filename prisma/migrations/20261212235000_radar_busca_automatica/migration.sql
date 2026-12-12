-- AlterTable
ALTER TABLE "radar_sources" ADD COLUMN "checkError" TEXT,
ADD COLUMN "checkedAt" TIMESTAMP(3),
ADD COLUMN "igHashtagId" TEXT;

-- AlterTable
ALTER TABLE "radar_items" ADD COLUMN "igMediaId" TEXT,
ADD COLUMN "inTop" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE UNIQUE INDEX "radar_items_igMediaId_key" ON "radar_items"("igMediaId");
