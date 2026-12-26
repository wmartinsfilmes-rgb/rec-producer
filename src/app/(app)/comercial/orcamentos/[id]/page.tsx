import { todayBR } from "@/lib/finance";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Printer } from "lucide-react";
import { db } from "@/lib/db";
import { QUOTE_STATUS_LABELS, QUOTE_STATUS_TONE, quoteCode, saleCode } from "@/lib/labels";
import { can, requirePermission } from "@/lib/session";
import { formatDate } from "@/lib/validators";
import { formatDateTime } from "@/lib/utils";
import { Alert, Badge, Button, Card, PageHeader } from "@/components/ui";
import { ActionButton } from "@/components/action-buttons";
import { ApproveForm } from "@/components/commercial/approve-form";
import { QuoteSheet } from "@/components/commercial/quote-sheet";
import { changeQuoteStatus, deleteQuote, duplicateQuote } from "../../actions";

export const metadata = { title: "Orçamento" };

export default async function QuotePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ salvo?: string; atualizado?: string }> }) {
  const me = await requirePermission("comercial", "ver");
  const { id } = await params;
  const sp = await searchParams;
  const q = await db.quote.findFirst({
    where: { id, deletedAt: null },
    include: { client: { select: { id: true, name: true, tradeName: true, deletedAt: true } }, seller: { select: { name: true } }, items: { orderBy: { position: "asc" } }, sale: { select: { id: true, number: true, deletedAt: true } } },
  });
  if (!q) notFound();
  const canEdit = can(me, "comercial", "editar");
  const open = ["RASCUNHO", "ENVIADO"].includes(q.status);
  const code = quoteCode(q.number);
  const today = todayBR().toISOString().slice(0, 10);
  const op = (o: string, label: string, confirmMessage?: string, variant: "secondary" | "danger" = "secondary") =>
    <ActionButton action={changeQuoteStatus} fields={{ id: q.id, op: o }} label={label} confirmMessage={confirmMessage} variant={variant} />;

  return (
    <>
      <div className="mb-2 text-sm"><Link href="/comercial/orcamentos" className="text-zinc-500 hover:underline">← Orçamentos</Link></div>
      <PageHeader title={`${code} · ${q.title}`} description={`${q.client.tradeName ?? q.client.name} · emitido em ${formatDate(q.issueDate)}`}
        actions={<>
          <Badge tone={QUOTE_STATUS_TONE[q.status]}>{QUOTE_STATUS_LABELS[q.status]}</Badge>
          <Link href={`/imprimir/orcamento/${q.id}`} target="_blank"><Button variant="secondary"><Printer className="size-4" />Página A4 / PDF</Button></Link>
          {canEdit && open && <Link href={`/comercial/orcamentos/${q.id}/editar`}><Button variant="secondary"><Pencil className="size-4" />Editar</Button></Link>}
        </>} />
      {(sp.salvo || sp.atualizado) && <div className="mb-4"><Alert tone="success">{sp.salvo ? "Orçamento criado." : "Orçamento atualizado."}</Alert></div>}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <QuoteSheet quote={q} />
        </div>
        <div className="space-y-6">
          <Card className="space-y-1 p-5 text-sm">
            <p><span className="text-zinc-500">Cliente:</span> {q.client.deletedAt ? <span className="font-medium">{q.client.name}</span> : <Link href={`/clientes/${q.client.id}`} className="font-medium hover:underline">{q.client.tradeName ?? q.client.name}</Link>}</p>
            <p><span className="text-zinc-500">Validade:</span> {formatDate(q.validUntil) || "não definida"}</p>
            <p><span className="text-zinc-500">Vendedor:</span> {q.seller?.name ?? "—"}</p>
            {q.sentAt && <p><span className="text-zinc-500">Enviado em:</span> {formatDateTime(q.sentAt)}</p>}
            {q.decidedAt && <p><span className="text-zinc-500">Decidido em:</span> {formatDateTime(q.decidedAt)}</p>}
            {q.sale && !q.sale.deletedAt && <p><span className="text-zinc-500">Venda:</span> <Link href={`/comercial/vendas/${q.sale.id}`} className="font-medium text-brand-700 hover:underline">{saleCode(q.sale.number)}</Link></p>}
          </Card>
          {canEdit && open && can(me, "comercial", "criar") && (
            <Card className="p-5"><h2 className="mb-3 font-semibold">Cliente aprovou?</h2><ApproveForm id={q.id} today={today} /></Card>
          )}
          {canEdit && (
            <Card className="space-y-3 p-5">
              <h2 className="font-semibold">Ações</h2>
              <div className="flex flex-wrap gap-2">
                {q.status === "RASCUNHO" && op("enviar", "Marcar como enviado")}
                {open && op("recusar", "Cliente recusou", "Marcar este orçamento como recusado?")}
                {open && op("cancelar", "Cancelar", "Cancelar este orçamento?")}
                {["RECUSADO", "CANCELADO"].includes(q.status) && op("reabrir", "Reabrir como rascunho")}
                {can(me, "comercial", "criar") && <ActionButton action={duplicateQuote} fields={{ id: q.id }} label="Duplicar" />}
                {can(me, "comercial", "excluir") && <ActionButton action={deleteQuote} fields={{ id: q.id }} label="Excluir" variant="danger" confirmMessage={`Excluir o orçamento ${code}?`} />}
              </div>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
