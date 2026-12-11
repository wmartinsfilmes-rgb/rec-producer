-- CreateTable
CREATE TABLE "roteiros" (
    "id" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "details" JSONB NOT NULL DEFAULT '[]',
    "structures" TEXT[],
    "durationMin" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "words" INTEGER NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "roteiros_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "roteiros_createdAt_idx" ON "roteiros"("createdAt");

