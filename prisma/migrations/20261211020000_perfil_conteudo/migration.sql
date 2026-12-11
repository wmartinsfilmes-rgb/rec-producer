-- AlterTable
ALTER TABLE "roteiros" ADD COLUMN     "perfilId" TEXT;

-- CreateTable
CREATE TABLE "perfis_conteudo" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "instagram" TEXT,
    "niche" TEXT NOT NULL,
    "city" TEXT,
    "audience" TEXT NOT NULL,
    "offer" TEXT,
    "differentials" TEXT,
    "tone" TEXT,
    "cta" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "perfis_conteudo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "perfis_conteudo_clientId_key" ON "perfis_conteudo"("clientId");

-- AddForeignKey
ALTER TABLE "roteiros" ADD CONSTRAINT "roteiros_perfilId_fkey" FOREIGN KEY ("perfilId") REFERENCES "perfis_conteudo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "perfis_conteudo" ADD CONSTRAINT "perfis_conteudo_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

