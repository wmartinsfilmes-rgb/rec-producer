import { todayBR } from "@/lib/finance";
import { db } from "@/lib/db";
import { quoteFormOptions } from "@/lib/commercial-options";
import { requirePermission } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { QuoteForm } from "@/components/commercial/quote-form";

export const metadata = { title: "Novo orçamento" };

export default async function NewQuotePage({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  await requirePermission("comercial", "criar");
  const sp = await searchParams;
  const opts = await quoteFormOptions();
  const client = sp.cliente ? await db.client.findFirst({ where: { id: sp.cliente, deletedAt: null }, select: { id: true } }) : null;
  const today = todayBR();
  const valid = new Date(today.getTime() + 15 * 86400_000);
  return (
    <>
      <PageHeader title="Novo orçamento" description="Escolha itens do catálogo ou escreva itens livres. O total é calculado na hora." />
      <Card className="p-5">
        <QuoteForm
          values={{ clientId: client?.id ?? "", title: "", issueDate: today.toISOString().slice(0, 10), validUntil: valid.toISOString().slice(0, 10), discount: "", paymentTerms: "", notes: "", sellerId: "", items: [] }}
          backHref="/comercial/orcamentos"
          {...opts}
        />
      </Card>
    </>
  );
}
