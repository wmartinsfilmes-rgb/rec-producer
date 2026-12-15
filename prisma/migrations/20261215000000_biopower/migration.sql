-- CreateTable
CREATE TABLE "bios_instagram" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "bio" TEXT NOT NULL,
    "link" TEXT,
    "nota" INTEGER NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "bios_instagram_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "bios_instagram_accountId_createdAt_idx" ON "bios_instagram"("accountId", "createdAt");

-- AddForeignKey
ALTER TABLE "bios_instagram" ADD CONSTRAINT "bios_instagram_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "instagram_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RLS (como as outras tabelas: o app acessa pelo usuário do banco; a API pública do Supabase fica bloqueada)
ALTER TABLE "bios_instagram" ENABLE ROW LEVEL SECURITY;
