import { db } from "@/lib/db";
import { contractFormOptions } from "@/lib/contract-options";
import { centsToInput } from "@/lib/money";
import { requirePermission } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { ContractForm } from "@/components/commercial/sale-forms";

export const metadata = { title: "Novo contrato" };

export default async function NewContractPage({ searchParams }: { searchParams: Promise<{ venda?: string; cliente?: string }> }) {
  await requirePermission("comercial", "criar");
  const sp = await searchParams;
  const sale = sp.venda ? await db.sale.findFirst({ where: { id: sp.venda, deletedAt: null } }) : null;
  const opts = await contractFormOptions(sale?.clientId);
  return (
    <>
      <PageHeader title="Novo contrato" />
      <Card className="p-5">
        <ContractForm
          values={{ clientId: sale?.clientId ?? sp.cliente ?? "", saleId: sale?.id ?? "", title: sale?.description ?? "", startDate: "", endDate: "", value: sale ? centsToInput(sale.total) : "", status: "RASCUNHO", fileUrl: "", notes: "" }}
          backHref={sale ? `/comercial/vendas/${sale.id}` : "/comercial/contratos"}
          {...opts}
        />
      </Card>
    </>
  );
}
