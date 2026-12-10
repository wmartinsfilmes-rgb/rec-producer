-- AlterTable
ALTER TABLE "clients" ADD COLUMN     "asaasCustomerId" TEXT;

-- AlterTable
ALTER TABLE "financial_entries" ADD COLUMN     "asaasPaymentId" TEXT,
ADD COLUMN     "boletoInvoiceUrl" TEXT,
ADD COLUMN     "boletoUrl" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "financial_entries_asaasPaymentId_key" ON "financial_entries"("asaasPaymentId");

