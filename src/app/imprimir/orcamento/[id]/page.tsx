import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { quoteCode } from "@/lib/labels";
import { formatBRL } from "@/lib/money";
import { requirePermission } from "@/lib/session";
import { formatCep, formatDocument, formatDate, formatPhone } from "@/lib/validators";
import { PrintButton } from "@/components/commercial/print-button";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const q = await db.quote.findFirst({ where: { id: (await params).id }, select: { number: true } });
  return { title: q ? `Orçamento ${quoteCode(q.number)}` : "Orçamento" };
}

export default async function PrintQuotePage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("comercial", "ver");
  const { id } = await params;
  const q = await db.quote.findFirst({ where: { id, deletedAt: null }, include: { client: true, seller: { select: { name: true } }, items: { orderBy: { position: "asc" } } } });
  if (!q) notFound();
  const c = q.client;
  const address = [c.street && `${c.street}${c.number ? `, ${c.number}` : ""}`, c.complement, c.district, c.city && `${c.city}${c.state ? `/${c.state}` : ""}`, c.zipCode && `CEP ${formatCep(c.zipCode)}`].filter(Boolean).join(" · ");

  return (
    <div className="min-h-dvh bg-zinc-100 py-8 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-[210mm] items-center justify-between px-4 print:hidden">
        <Link href={`/comercial/orcamentos/${q.id}`} className="text-sm text-zinc-600 hover:underline">← Voltar ao orçamento</Link>
        <PrintButton />
      </div>
      <article className="mx-auto max-w-[210mm] bg-white p-[14mm] text-[13px] leading-relaxed text-zinc-900 shadow print:max-w-none print:p-0 print:shadow-none">
        <header className="mb-8 flex items-start justify-between gap-6 border-b-2 border-brand-600 pb-5">
          <Image src="/brand/logo-horizontal.png" alt="REC Producer" width={900} height={131} className="h-9 w-auto" priority />
          <div className="text-right">
            <p className="text-lg font-semibold">Orçamento {quoteCode(q.number)}</p>
            <p className="text-zinc-600">Emitido em {formatDate(q.issueDate)}</p>
            {q.validUntil && <p className="text-zinc-600">Válido até {formatDate(q.validUntil)}</p>}
          </div>
        </header>
        <section className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Cliente</p>
          <p className="text-base font-semibold">{c.name}</p>
          {c.tradeName && c.tradeName !== c.name && <p>{c.tradeName}</p>}
          {c.document && <p>{c.type === "PJ" ? "CNPJ" : "CPF"} {formatDocument(c.document)}</p>}
          {address && <p className="text-zinc-600">{address}</p>}
          {(c.email || c.phone) && <p className="text-zinc-600">{[c.email, c.phone && formatPhone(c.phone)].filter(Boolean).join(" · ")}</p>}
        </section>
        <h1 className="mb-3 text-lg font-semibold">{q.title}</h1>
        <table className="mb-6 w-full border-collapse">
          <thead><tr className="border-b border-zinc-300 text-left text-xs uppercase tracking-wide text-zinc-500"><th className="py-2">Descrição</th><th className="py-2 text-right">Qtd.</th><th className="py-2 text-right">Unitário</th><th className="py-2 text-right">Total</th></tr></thead>
          <tbody>
            {q.items.map((i) => (
              <tr key={i.id} className="border-b border-zinc-100 align-top">
                <td className="py-2 pr-4">{i.description}</td>
                <td className="whitespace-nowrap py-2 text-right">{String(i.quantity).replace(".", ",")} {i.unit}</td>
                <td className="whitespace-nowrap py-2 text-right tabular-nums">{formatBRL(i.unitPrice)}</td>
                <td className="whitespace-nowrap py-2 text-right tabular-nums">{formatBRL(i.total)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><td colSpan={3} className="pt-3 text-right">Subtotal</td><td className="pt-3 text-right tabular-nums">{formatBRL(q.subtotal)}</td></tr>
            {q.discount > 0 && <tr><td colSpan={3} className="text-right">Desconto</td><td className="text-right tabular-nums">− {formatBRL(q.discount)}</td></tr>}
            <tr className="text-base font-semibold"><td colSpan={3} className="pt-1 text-right">Total</td><td className="pt-1 text-right tabular-nums text-brand-700">{formatBRL(q.total)}</td></tr>
          </tfoot>
        </table>
        {q.paymentTerms && <section className="mb-4"><p className="font-semibold">Condições de pagamento</p><p className="whitespace-pre-line">{q.paymentTerms}</p></section>}
        {q.notes && <section className="mb-4"><p className="font-semibold">Observações</p><p className="whitespace-pre-line">{q.notes}</p></section>}
        {q.seller && <p className="mt-8 text-zinc-600">Atendimento: {q.seller.name}</p>}
      </article>
    </div>
  );
}
