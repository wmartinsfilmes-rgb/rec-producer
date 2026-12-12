-- Link de leitura do calendário de posts para o cliente (só adiciona colunas, nada é apagado)
ALTER TABLE "instagram_accounts" ADD COLUMN "shareToken" TEXT;
ALTER TABLE "instagram_accounts" ADD COLUMN "shareCreatedAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "instagram_accounts_shareToken_key" ON "instagram_accounts"("shareToken");
