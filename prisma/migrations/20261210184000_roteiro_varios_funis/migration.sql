-- Etapa do funil passa a aceitar mais de uma (TOPO, MEIO, FUNDO).
ALTER TABLE "roteiros" ADD COLUMN "funnels" TEXT[] DEFAULT ARRAY['TOPO']::TEXT[];
UPDATE "roteiros" SET "funnels" = CASE "funnel" WHEN 'TODOS' THEN ARRAY['TOPO','MEIO','FUNDO']::TEXT[] ELSE ARRAY["funnel"]::TEXT[] END;
ALTER TABLE "roteiros" DROP COLUMN "funnel";
