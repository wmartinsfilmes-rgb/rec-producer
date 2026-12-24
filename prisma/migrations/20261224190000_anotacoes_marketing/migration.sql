-- CreateTable
CREATE TABLE "anotacoes_marketing" (
    "id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "curso" TEXT,
    "texto" TEXT NOT NULL,
    "aplicadaEm" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "anotacoes_marketing_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "anotacoes_marketing_deletedAt_createdAt_idx" ON "anotacoes_marketing"("deletedAt", "createdAt");

-- RLS (como as outras tabelas: o app acessa pelo usuário do banco; a API pública do Supabase fica bloqueada)
ALTER TABLE "anotacoes_marketing" ENABLE ROW LEVEL SECURITY;
