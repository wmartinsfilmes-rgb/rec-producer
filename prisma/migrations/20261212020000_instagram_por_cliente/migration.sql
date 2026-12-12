-- Instagram de vários clientes: cada conta conectada pode ser ligada a um cliente do CRM.
-- Só acrescenta uma coluna; nenhum dado existente é apagado.
ALTER TABLE "instagram_accounts" ADD COLUMN "clientId" TEXT;
CREATE UNIQUE INDEX "instagram_accounts_clientId_key" ON "instagram_accounts"("clientId");
ALTER TABLE "instagram_accounts" ADD CONSTRAINT "instagram_accounts_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;
