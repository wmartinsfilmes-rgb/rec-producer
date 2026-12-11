-- CreateEnum
CREATE TYPE "PostFormat" AS ENUM ('REELS', 'CARROSSEL', 'FOTO', 'STORY');

-- CreateEnum
CREATE TYPE "PostStatus" AS ENUM ('IDEIA', 'PRODUCAO', 'AGENDADO', 'PUBLICADO');

-- CreateEnum
CREATE TYPE "CampaignStatus" AS ENUM ('PLANEJADA', 'ATIVA', 'PAUSADA', 'ENCERRADA');

-- CreateTable
CREATE TABLE "social_posts" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "format" "PostFormat" NOT NULL DEFAULT 'REELS',
    "status" "PostStatus" NOT NULL DEFAULT 'IDEIA',
    "scheduledAt" TIMESTAMP(3),
    "caption" TEXT,
    "clientId" TEXT,
    "link" TEXT,
    "likes" INTEGER,
    "comments" INTEGER,
    "reach" INTEGER,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "social_posts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "message_templates" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "message_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ad_campaigns" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "objective" TEXT NOT NULL,
    "platforms" TEXT NOT NULL,
    "status" "CampaignStatus" NOT NULL DEFAULT 'PLANEJADA',
    "clientId" TEXT,
    "startDate" DATE,
    "endDate" DATE,
    "budget" INTEGER,
    "spent" INTEGER,
    "results" INTEGER,
    "resultLabel" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "ad_campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "social_posts_scheduledAt_idx" ON "social_posts"("scheduledAt");

-- AddForeignKey
ALTER TABLE "social_posts" ADD CONSTRAINT "social_posts_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ad_campaigns" ADD CONSTRAINT "ad_campaigns_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

