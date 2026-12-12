-- Google Agenda: conta conectada e vínculo dos compromissos.
CREATE TABLE "google_calendars" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "calendarId" TEXT NOT NULL DEFAULT 'primary',
    "tokenEnc" TEXT NOT NULL,
    "connectedById" TEXT,
    "lastSyncAt" TIMESTAMP(3),
    "lastSyncError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "google_calendars_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "events" ADD COLUMN "googleUpdated" TEXT;
CREATE UNIQUE INDEX "events_googleEventId_key" ON "events"("googleEventId");

-- Supabase: mesma regra das outras tabelas (RLS ligado, acesso só pelo servidor).
ALTER TABLE "google_calendars" ENABLE ROW LEVEL SECURITY;
