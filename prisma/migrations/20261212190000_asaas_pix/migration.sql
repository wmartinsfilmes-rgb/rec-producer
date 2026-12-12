-- Cobrança do Asaas com Pix: guarda o Pix copia e cola e o último status conferido. Só adiciona colunas.
ALTER TABLE "financial_entries" ADD COLUMN "pixPayload" TEXT;
ALTER TABLE "financial_entries" ADD COLUMN "asaasStatus" TEXT;
