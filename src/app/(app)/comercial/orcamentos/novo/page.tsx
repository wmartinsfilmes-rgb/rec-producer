import { todayBR } from "@/lib/finance";
import { db } from "@/lib/db";
import { quoteFormOptions } from "@/lib/commercial-options";
import { QUOTE_DEFAULTS } from "@/lib/quote-text";
import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/ui";
import { QuoteForm } from "@/components/commercial/quote-form";

export const metadata = { title: "Novo orçamento" };

export default async function NewQuotePage({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  await requirePermission("comercial", "criar");
  const sp = await searchParams;
  const opts = await quoteFormOptions();
  const client = sp.cliente ? await db.client.findFirst({ where: { id: sp.cliente, deletedAt: null }, select: { name: true, tradeName: true } }) : null;
  const today = todayBR();
  return (
    <>
      <PageHeader title="Novo orçamento" description="Clique em qualquer texto da folha para escrever. O PDF sai igual ao que você vê aqui." />
      <QuoteForm
        values={{
          clientName: client ? client.tradeName ?? client.name : "", title: "", issueDate: today.toISOString().slice(0, 10), validDays: String(QUOTE_DEFAULTS.validDays), investment: "",
          paymentTerms: QUOTE_DEFAULTS.paymentTerms, notes: QUOTE_DEFAULTS.notes, sellerId: "", items: QUOTE_DEFAULTS.items.map((description) => ({ description, catalogItemId: "" })),
        }}
        backHref="/comercial/orcamentos"
        {...opts}
      />
    </>
  );
}
