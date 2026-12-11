-- Duração dos roteiros passa a ser em segundos (15 s a 4 min).
ALTER TABLE "roteiros" RENAME COLUMN "durationMin" TO "durationSec";
UPDATE "roteiros" SET "durationSec" = "durationSec" * 60;
