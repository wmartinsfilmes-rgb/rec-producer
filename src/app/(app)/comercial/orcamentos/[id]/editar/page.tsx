import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { quoteFormOptions } from "@/lib/commercial-options";
import { quoteCode } from "@/lib/labels";
import { centsToInput } from "@/lib/money";
import { validityDays } from "@/lib/quote-text";
import { requirePermission } from "@/lib/session";
import { toDateInput } from "@/lib/validators";
import { PageHeader } from "@/components/ui";
import { QuoteForm } from "@/components/commercial/quote-form";

export const metadata = { title: "Editar orçamento" };

export default async function EditQuotePage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("comercial", "editar");
  const { id } = await params;
  const q = await db.quote.findFirst({ where: { id, deletedAt: null }, include: { items: { orderBy: { position: "asc" } } } });
  if (!q) notFound();
  if (!["RASCUNHO", "ENVIADO"].includes(q.status)) redirect(`/comercial/orcamentos/${q.id}`);
  const opts = await quoteFormOptions();
  if (!opts.clients.some((c) => c.id === q.clientId)) {
    const c = await db.client.findUnique({ where: { id: q.clientId }, select: { id: true, name: true, tradeName: true } });
    if (c) opts.clients.push(c);
  }
  return (
    <>
      <PageHeader title={`Editar ${quoteCode(q.number)}`} description="Clique em qualquer texto da folha para escrever. O PDF sai igual ao que você vê aqui." />
      <QuoteForm
        values={{
          id: q.id, clientId: q.clientId, title: q.title, issueDate: toDateInput(q.issueDate), validDays: String(validityDays(q.issueDate, q.validUntil) ?? ""), investment: centsToInput(q.total),
          paymentTerms: q.paymentTerms ?? "", notes: q.notes ?? "", sellerId: q.sellerId ?? "",
          items: q.items.map((i) => ({ catalogItemId: i.catalogItemId ?? "", description: i.description })),
        }}
        backHref={`/comercial/orcamentos/${q.id}`}
        {...opts}
      />
    </>
  );
}
