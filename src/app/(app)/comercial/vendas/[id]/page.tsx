import { todayBR } from "@/lib/finance";
import { Brl } from "@/components/finance/money-cell";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { db } from "@/lib/db";
import { activeEmployees } from "@/lib/client-options";
import { CONTRACT_STATUS_LABELS, CONTRACT_STATUS_TONE, SALE_STATUS_LABELS, contractCode, quoteCode, saleCode } from "@/lib/labels";
import { centsToInput } from "@/lib/money";
import { can, requirePermission } from "@/lib/session";
import { formatDate, toDateInput } from "@/lib/validators";
import { Alert, Badge, Button, Card, PageHeader } from "@/components/ui";
import { BoletoCell } from "@/components/finance/boleto-cell";
import { asaasConfigured } from "@/lib/asaas";
import { ActionButton } from "@/components/action-buttons";
import { CancelSaleForm, ReceivablesForm, SaleForm } from "@/components/commercial/sale-forms";
import { StatusBadge } from "@/components/finance/status-badge";
import { deleteSale } from "../../actions";

export const metadata = { title: "Venda" };

export default async function SalePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ salvo?: string; atualizado?: string; gerada?: string }> }) {
  const me = await requirePermission("comercial", "ver");
  const { id } = await params;
  const sp = await searchParams;
  const s = await db.sale.findFirst({
    where: { id, deletedAt: null },
    include: {
      client: { select: { id: true, name: true, tradeName: true } }, quote: { select: { id: true, number: true } },
      contracts: { where: { deletedAt: null }, orderBy: { number: "asc" } },
      entries: { where: { deletedAt: null }, orderBy: [{ dueDate: "asc" }, { installmentNumber: "asc" }] },
    },
  });
  if (!s) notFound();
  const [clients, sellers, accounts] = await Promise.all([
    db.client.findMany({ where: { OR: [{ deletedAt: null, active: true }, { id: s.clientId }] }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    activeEmployees(),
    db.financialAccount.findMany({ where: { deletedAt: null, active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const canEdit = can(me, "comercial", "editar") && s.status === "ATIVA";
  const today = todayBR().toISOString().slice(0, 10);
  const received = s.entries.filter((e) => e.paidAt).reduce((a, e) => a + e.amount, 0);
  const launched = s.entries.reduce((a, e) => a + e.amount, 0);

  return (
    <>
      <div className="mb-2 text-sm"><Link href="/comercial/vendas" className="text-zinc-500 hover:underline">← Vendas</Link></div>
      <PageHeader title={`${saleCode(s.number)} · ${s.description}`} description={<>{s.client.tradeName ?? s.client.name} · {formatDate(s.saleDate)} · <Brl cents={s.total} /></>}
        actions={<Badge tone={s.status === "ATIVA" ? "green" : "red"}>{SALE_STATUS_LABELS[s.status]}</Badge>} />
      {sp.gerada && <div className="mb-4"><Alert tone="success">Orçamento aprovado. Esta venda foi criada com os valores dele. Agora você pode lançar as parcelas em Contas a receber.</Alert></div>}
      {(sp.salvo || sp.atualizado) && <div className="mb-4"><Alert tone="success">{sp.salvo ? "Venda registrada." : "Venda atualizada."}</Alert></div>}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="p-5">
            {s.quote && <p className="mb-4 text-sm text-zinc-600">Gerada pelo orçamento <Link href={`/comercial/orcamentos/${s.quote.id}`} className="font-medium text-brand-700 hover:underline">{quoteCode(s.quote.number)}</Link>.</p>}
            <SaleForm
              values={{ id: s.id, clientId: s.clientId, description: s.description, saleDate: toDateInput(s.saleDate), total: centsToInput(s.total), paymentMethod: s.paymentMethod ?? "", paymentTerms: s.paymentTerms ?? "", notes: s.notes ?? "", sellerId: s.sellerId ?? "", fromQuote: !!s.quoteId }}
              clients={clients} sellers={sellers} backHref="/comercial/vendas" disabled={!canEdit} />
          </Card>
          <Card>
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3 dark:border-zinc-800">
              <h2 className="font-semibold">Contratos</h2>
              {can(me, "comercial", "criar") && <Link href={`/comercial/contratos/novo?venda=${s.id}`}><Button variant="secondary"><Plus className="size-4" />Novo contrato</Button></Link>}
            </div>
            {s.contracts.length === 0 ? <p className="px-5 py-6 text-sm text-zinc-500">Nenhum contrato ligado.</p> : (
              <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {s.contracts.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <Link href={`/comercial/contratos/${c.id}`} className="hover:underline"><span className="font-mono text-xs">{contractCode(c.number)}</span> · {c.title}</Link>
                    <Badge tone={CONTRACT_STATUS_TONE[c.status]}>{CONTRACT_STATUS_LABELS[c.status]}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="mb-1 font-semibold">Financeiro</h2>
            {s.entries.length > 0 ? (
              <>
                <p className="mb-3 text-sm text-zinc-500">Recebido <Brl cents={received} /> de <Brl cents={launched} />.</p>
                <ul className="space-y-2 text-sm">
                  {s.entries.map((e) => (
                    <li key={e.id} className="flex items-center justify-between gap-2">
                      <Link href={`/financeiro/lancamentos/${e.id}`} className="hover:underline">{e.installmentNumber ? `${e.installmentNumber}/${e.installmentTotal}` : "Parcela única"} · {formatDate(e.dueDate)}</Link>
                      <span className="flex items-center gap-2">
                        {(s.paymentMethod === "Boleto" || e.boletoUrl) && !e.paidAt && <BoletoCell id={e.id} url={e.boletoUrl ?? e.boletoInvoiceUrl} configured={asaasConfigured()} canEdit={can(me, "financeiro", "editar")} />}
                        <span className="tabular-nums"><Brl cents={e.amount} /></span><StatusBadge entry={e} />
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            ) : s.status === "ATIVA" && can(me, "financeiro", "criar") ? (
              <>
                <p className="mb-3 text-sm text-zinc-500">Ainda não lançada. Divida o valor em parcelas mensais em Contas a receber.</p>
                <ReceivablesForm id={s.id} accounts={accounts} today={today} />
              </>
            ) : <p className="text-sm text-zinc-500">Sem lançamentos no Financeiro.</p>}
          </Card>
          {canEdit && <Card className="p-5"><h2 className="mb-3 font-semibold">Cancelar venda</h2><CancelSaleForm id={s.id} /></Card>}
          {can(me, "comercial", "excluir") && (
            <Card className="p-5">
              <h2 className="mb-1 font-semibold">Excluir</h2>
              <p className="mb-3 text-sm text-zinc-500">Use só para lançamentos errados. Para desistências, cancele.</p>
              <ActionButton action={deleteSale} fields={{ id: s.id }} label="Excluir venda" variant="danger" confirmMessage={`Excluir a venda ${saleCode(s.number)}?${s.quoteId ? " O orçamento volta para Enviado." : ""}`} />
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
