import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { quoteCode } from "@/lib/labels";
import { formatBRL } from "@/lib/money";
import { requirePermission } from "@/lib/session";
import { formatCep, formatDocument, formatDate, formatPhone } from "@/lib/validators";
import { A4Document, type A4Block } from "@/components/commercial/a4-document";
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

  const label = "font-mono text-[10px] uppercase tracking-[0.08em] text-[#a7052f]";
  const muted = "text-[#4a5362]";
  const cols = "grid grid-cols-[1fr_24mm_30mm_32mm] gap-x-3";
  // Textos longos viram um bloco por linha, para poderem continuar na página seguinte.
  const textBlocks = (key: string, title: string, text: string): A4Block[] =>
    text.split(/\r?\n/).map((line, n) => ({
      key: `${key}-${n}`,
      node: <>{n === 0 && <p className={`${label} pb-1 pt-6`}>{title}</p>}<p className="min-h-[1lh] break-words">{line}</p></>,
    }));

  const blocks: A4Block[] = [
    {
      key: "cliente",
      node: (
        <section className="pb-6">
          <p className={label}>Cliente</p>
          <p className="text-base font-semibold">{c.name}</p>
          {c.tradeName && c.tradeName !== c.name && <p>{c.tradeName}</p>}
          {c.document && <p className={muted}>{c.type === "PJ" ? "CNPJ" : "CPF"} {formatDocument(c.document)}</p>}
          {address && <p className={muted}>{address}</p>}
          {(c.email || c.phone) && <p className={muted}>{[c.email, c.phone && formatPhone(c.phone)].filter(Boolean).join(" · ")}</p>}
        </section>
      ),
    },
    { key: "titulo", node: <h1 className="break-words pb-4 text-2xl font-semibold leading-tight">{q.title}</h1> },
    ...q.items.map((i) => ({
      key: i.id,
      item: true,
      node: (
        <div className={`${cols} border-b border-[#d5d9e0] py-2`}>
          <p className="min-w-0 whitespace-pre-line break-words">{i.description}</p>
          <p className="text-right">{String(i.quantity).replace(".", ",")} {i.unit}</p>
          <p className="whitespace-nowrap text-right tabular-nums">{formatBRL(i.unitPrice)}</p>
          <p className="whitespace-nowrap text-right tabular-nums">{formatBRL(i.total)}</p>
        </div>
      ),
    })),
    {
      key: "total",
      node: (
        <div className="ml-auto w-[80mm] pt-4">
          {q.discount > 0 && (
            <>
              <p className="flex justify-between"><span>Subtotal</span><span className="tabular-nums">{formatBRL(q.subtotal)}</span></p>
              <p className="flex justify-between"><span>Desconto</span><span className="tabular-nums">− {formatBRL(q.discount)}</span></p>
            </>
          )}
          <p className="mt-2 flex items-baseline justify-between border-t-2 border-[#000b1f] pt-2 text-lg font-semibold"><span>Total</span><span className="tabular-nums">{formatBRL(q.total)}</span></p>
        </div>
      ),
    },
    ...(q.paymentTerms ? textBlocks("pagamento", "Condições de pagamento", q.paymentTerms) : []),
    ...(q.notes ? textBlocks("observacoes", "Observações", q.notes) : []),
    ...(q.seller ? [{ key: "vendedor", node: <p className={`pt-6 ${muted}`}>Atendimento: {q.seller.name}</p> }] : []),
  ];

  return (
    <div className="min-h-dvh bg-zinc-200 py-6 print:min-h-0 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-[210mm] flex-wrap items-center justify-between gap-2 px-4 print:hidden">
        <Link href={`/comercial/orcamentos/${q.id}`} className="text-sm text-zinc-700 hover:underline">← Voltar ao orçamento</Link>
        <PrintButton />
      </div>
      <A4Document
        blocks={blocks}
        header={
          <>
            <p className="text-lg font-semibold leading-tight">Orçamento {quoteCode(q.number)}</p>
            <p className={`text-xs ${muted}`}>Emitido em {formatDate(q.issueDate)}</p>
            {q.validUntil && <p className={`text-xs ${muted}`}>Válido até {formatDate(q.validUntil)}</p>}
          </>
        }
        itemHeader={<div className={`${cols} ${label} border-b-2 border-[#000b1f] pb-1.5`}><p>Descrição</p><p className="text-right">Qtd.</p><p className="text-right">Unitário</p><p className="text-right">Total</p></div>}
      />
    </div>
  );
}
