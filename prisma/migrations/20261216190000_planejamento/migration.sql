-- CreateTable
CREATE TABLE "planejamentos" (
    "id" TEXT NOT NULL,
    "ano" INTEGER NOT NULL,
    "dados" JSONB NOT NULL,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "planejamentos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "planejamentos_ano_key" ON "planejamentos"("ano");

-- RLS (como as outras tabelas: o app acessa pelo usuário do banco; a API pública do Supabase fica bloqueada)
ALTER TABLE "planejamentos" ENABLE ROW LEVEL SECURITY;

-- Módulo novo "planejamento": o perfil Administrador (isSystem) recebe todas as ações.
INSERT INTO "role_permissions" ("id", "roleId", "module", "action")
SELECT 'planej_' || r."id" || '_' || a.action, r."id", 'planejamento', a.action
FROM "roles" r
CROSS JOIN (VALUES ('ver'), ('criar'), ('editar'), ('excluir'), ('exportar')) AS a(action)
WHERE r."isSystem" = true
ON CONFLICT ("roleId", "module", "action") DO NOTHING;
