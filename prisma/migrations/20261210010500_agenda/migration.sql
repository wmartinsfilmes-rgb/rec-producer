-- CreateEnum
CREATE TYPE "EventKind" AS ENUM ('GRAVACAO', 'REUNIAO', 'ENTREGA', 'VISITA', 'OUTRO');

-- CreateTable
CREATE TABLE "events" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "kind" "EventKind" NOT NULL DEFAULT 'REUNIAO',
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3),
    "allDay" BOOLEAN NOT NULL DEFAULT false,
    "location" TEXT,
    "clientId" TEXT,
    "notes" TEXT,
    "googleEventId" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "events_startsAt_idx" ON "events"("startsAt");

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- O perfil de sistema (Administrador) ganha acesso total ao novo módulo Agenda.
INSERT INTO "role_permissions" ("id", "roleId", "module", "action")
SELECT 'agenda_' || r."id" || '_' || a.action, r."id", 'agenda', a.action
FROM "roles" r CROSS JOIN (VALUES ('ver'), ('criar'), ('editar'), ('excluir'), ('exportar')) AS a(action)
WHERE r."isSystem" = true
ON CONFLICT DO NOTHING;
