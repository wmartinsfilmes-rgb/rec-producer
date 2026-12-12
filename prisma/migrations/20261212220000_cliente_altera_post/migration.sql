-- Chave por link: o cliente pode mudar data e legenda dos posts (só adiciona coluna, nada é apagado)
ALTER TABLE "instagram_accounts" ADD COLUMN "shareAllowEdit" BOOLEAN NOT NULL DEFAULT false;
