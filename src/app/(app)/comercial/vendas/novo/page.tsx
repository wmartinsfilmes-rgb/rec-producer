import { todayBR } from "@/lib/finance";
import { db } from "@/lib/db";
import { activeEmployees } from "@/lib/client-options";
import { can, requirePermission } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { SaleForm } from "@/components/commercial/sale-forms";

export const metadata = { title: "Registrar venda" };

export default async function NewSalePage({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  const me = await requirePermission("comercial", "criar");
  const sp = await searchParams;
  const [clients, sellers] = await Promise.all([db.client.findMany({ where: { deletedAt: null, active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }), activeEmployees()]);
  return (
    <>
      <PageHeader title="Registrar venda" description="Para vendas fechadas sem orçamento. Vendas com orçamento são criadas ao aprová-lo." />
      <Card className="p-5">
        <SaleForm values={{ clientId: sp.cliente ?? "", description: "", saleDate: todayBR().toISOString().slice(0, 10), total: "", paymentMethod: "", paymentTerms: "", notes: "", sellerId: "", fromQuote: false }}
          clients={clients} sellers={sellers} backHref="/comercial/vendas" askPaymentDate={can(me, "financeiro", "criar")} />
      </Card>
    </>
  );
}
