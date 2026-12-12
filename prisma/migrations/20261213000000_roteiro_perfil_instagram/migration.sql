-- Roteiro guarda o perfil do Instagram escolhido (só adiciona coluna, nada é apagado)
ALTER TABLE "roteiros" ADD COLUMN "instagramAccountId" TEXT;
ALTER TABLE "roteiros" ADD CONSTRAINT "roteiros_instagramAccountId_fkey" FOREIGN KEY ("instagramAccountId") REFERENCES "instagram_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
