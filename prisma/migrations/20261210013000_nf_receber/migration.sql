-- AlterTable
ALTER TABLE "financial_entries" ADD COLUMN     "invoiceDate" DATE,
ADD COLUMN     "invoiceNumber" TEXT,
ADD COLUMN     "invoiceRequired" BOOLEAN;


-- Quem já tem NF emitida (ex.: "nf SIM" da planilha) precisava de nota.
UPDATE "financial_entries" SET "invoiceRequired" = "invoiceIssued" WHERE "invoiceIssued" IS NOT NULL;
