-- CreateEnum
CREATE TYPE "RadarKind" AS ENUM ('PERFIL', 'HASHTAG');

-- CreateTable
CREATE TABLE "radar_sources" (
    "id" TEXT NOT NULL,
    "kind" "RadarKind" NOT NULL,
    "value" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "radar_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "radar_items" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT,
    "permalink" TEXT NOT NULL,
    "author" TEXT,
    "caption" TEXT,
    "mediaType" TEXT,
    "likes" INTEGER,
    "comments" INTEGER,
    "views" INTEGER,
    "postedAt" TIMESTAMP(3),
    "score" DOUBLE PRECISION,
    "origin" TEXT NOT NULL DEFAULT 'MANUAL',
    "notes" TEXT,
    "ideaPostId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "radar_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "radar_items_createdAt_idx" ON "radar_items"("createdAt");

-- AddForeignKey
ALTER TABLE "radar_items" ADD CONSTRAINT "radar_items_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "radar_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Um mesmo perfil/hashtag e uma mesma publicação não se repetem (entre os não excluídos).
CREATE UNIQUE INDEX "radar_sources_kind_value_active_key" ON "radar_sources"("kind", "value") WHERE "deletedAt" IS NULL;
CREATE UNIQUE INDEX "radar_items_permalink_active_key" ON "radar_items"("permalink") WHERE "deletedAt" IS NULL;
