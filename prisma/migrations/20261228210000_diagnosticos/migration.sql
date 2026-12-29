-- CreateTable
CREATE TABLE "diagnosticos" (
    "id" TEXT NOT NULL,
    "ref" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "whatsapp" TEXT NOT NULL,
    "email" TEXT,
    "instagram" TEXT,
    "seguidores" TEXT,
    "nicho" TEXT,
    "dores" TEXT[],
    "renda" TEXT,
    "etapa" INTEGER NOT NULL,
    "perfil" JSONB,
    "reelId" TEXT,
    "analise" JSONB,
    "consultas" INTEGER NOT NULL DEFAULT 0,
    "iaEm" TIMESTAMP(3),
    "origem" JSONB,
    "concluidoEm" TIMESTAMP(3),
    "contatadoEm" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "diagnosticos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "diagnosticos_ref_key" ON "diagnosticos"("ref");

-- CreateIndex
CREATE INDEX "diagnosticos_deletedAt_createdAt_idx" ON "diagnosticos"("deletedAt", "createdAt");

-- RLS (como as outras tabelas: o app acessa pelo usuário do banco; a API pública do Supabase fica bloqueada)
ALTER TABLE "diagnosticos" ENABLE ROW LEVEL SECURITY;
