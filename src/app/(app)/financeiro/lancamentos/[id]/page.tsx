import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { db } from "@/lib/db";
import { MONTHS, entryText, todayBR } from "@/lib/finance";
import { entryFormOptions } from "@/lib/finance-options";
import { centsToInput } from "@/lib/money";
import { can, requirePermission } from "@/lib/session";
import { formatDate, toDateInput } from "@/lib/validators";
import { Alert, Button, Card, PageHeader } from "@/components/ui";
import { ActionButton } from "@/components/action-buttons";
import { EntryForm } from "@/components/finance/entry-form";
import { Money } from "@/components/finance/money-cell";
import { PayForm } from "@/components/finance/pay-form";
import { StatusBadge } from "@/components/finance/status-badge";
import { ChargePanel } from "@/components/finance/charge-parts";
import { STATUS_LABEL, asaasConfigured } from "@/lib/asaas";
import { deleteEntry, unmarkPaid } from "../../actions";

export const metadata = { title: "Lançamento" };

export default async function EntryPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ salvo?: string; cobranca?: string; motivo?: string }> }) {
  const me = await requirePermission("financeiro", "ver");
  const { id } = await params;
  const sp = await searchParams;
  const e = await db.financialEntry.findFirst({
    where: { id, deletedAt: null },
    include: {
      parent: { select: { id: true, description: true, deletedAt: true } },
      costs: { where: { deletedAt: null }, orderBy: { createdAt: "asc" } },
      importBatch: { select: { fileName: true, createdAt: true } },
    },
  });
  if (!e) notFound();
  const [opts, siblings] = await Promise.all([
    entryFormOptions(),
    e.installmentGroupId
      ? db.financialEntry.findMany({ where: { installmentGroupId: e.installmentGroupId, deletedAt: null }, orderBy: { installmentNumber: "asc" } })
      : Promise.resolve([]),
  ]);
  // Garante que a conta/categoria/cliente atuais aparecem mesmo se estiverem inativos.
  for (const [list, cur] of [[opts.accounts, e.accountId], [opts.clients, e.clientId]] as const) {
    if (cur && !list.some((o) => o.id === cur)) {
      const extra = list === opts.accounts ? await db.financialAccount.findUnique({ where: { id: cur }, select: { id: true, name: true } }) : await db.client.findUnique({ where: { id: cur }, select: { id: true, name: true } });
      if (extra) (list as { id: string; name: string }[]).push(extra);
    }
  }
  if (e.categoryId && !opts.categories.some((c) => c.id === e.categoryId)) {
    const c = await db.financialCategory.findUnique({ where: { id: e.categoryId }, select: { id: true, name: true, type: true } });
    if (c) opts.categories.push(c);
  }
  const today = todayBR();
  const canEdit = can(me, "financeiro", "editar");
  const canDelete = can(me, "financeiro", "excluir");
  const isRevenue = e.type === "RECEITA";
  const monthHref = `/financeiro/${e.competenceYear}/${e.competenceMonth}`;
  const costTotal = e.costs.reduce((s, c) => s + c.amount, 0);
  const created = Number(sp.salvo);

  return (
    <>
      <div className="mb-2 text-sm"><Link href={monthHref} className="text-zinc-500 hover:underline">← {MONTHS[e.competenceMonth - 1]} {e.competenceYear}</Link></div>
      <PageHeader
        title={entryText(e.description)}
        description={`${isRevenue ? "Receita" : "Despesa"} de ${MONTHS[e.competenceMonth - 1].toLowerCase()} de ${e.competenceYear}`}
        actions={<StatusBadge entry={e} today={today} />}
      />
      {sp.cobranca === "ok" && <div className="mb-4"><Alert tone="success">Cobrança gerada no Asaas. Copie o link de pagamento ao lado e mande para o cliente.</Alert></div>}
      {sp.cobranca === "erro" && <div className="mb-4"><Alert>A conta a receber foi criada, mas o Asaas não gerou a cobrança: {sp.motivo || "erro desconhecido"}. Corrija e use o botão Gerar boleto e Pix ao lado.</Alert></div>}
      {created > 0 && <div className="mb-4"><Alert tone="success">{created > 1 ? `${created} parcelas criadas, uma por mês.` : "Lançamento criado."}</Alert></div>}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="p-5">
            <EntryForm
              values={{
                id: e.id, type: e.type, description: entryText(e.description), clientId: e.clientId ?? "", counterparty: e.counterparty ?? "", amount: centsToInput(e.amount),
                competence: `${e.competenceYear}-${String(e.competenceMonth).padStart(2, "0")}`, dueDate: toDateInput(e.dueDate), paidAt: toDateInput(e.paidAt),
                accountId: e.accountId ?? "", categoryId: e.categoryId ?? "", invoiceIssued: e.invoiceIssued == null ? "" : e.invoiceIssued ? "sim" : "nao",
                parentId: e.parentId ?? "", notes: e.notes ?? "",
              }}
              parentLabel={e.parent && !e.parent.deletedAt ? entryText(e.parent.description) : undefined}
              backHref={monthHref}
              canSave={canEdit}
              today={toDateInput(today)}
              {...opts}
            />
          </Card>

          {isRevenue && (
            <Card>
              <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3 dark:border-zinc-800">
                <div>
                  <h2 className="font-semibold">Custos deste trabalho</h2>
                  <p className="text-xs text-zinc-500">Saldo do trabalho: <Money cents={e.amount - costTotal} tone="auto" /></p>
                </div>
                {can(me, "financeiro", "criar") && <Link href={`/financeiro/lancamentos/novo?custoDe=${e.id}`}><Button variant="secondary"><Plus className="size-4" />Adicionar custo</Button></Link>}
              </div>
              {e.costs.length === 0 ? <p className="px-5 py-6 text-sm text-zinc-500">Nenhum custo ligado.</p> : (
                <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {e.costs.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                      <Link href={`/financeiro/lancamentos/${c.id}`} className="hover:underline">{c.description}</Link>
                      <span className="flex items-center gap-3"><StatusBadge entry={c} today={today} /><Money cents={c.amount} tone="out" /></span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="mb-3 font-semibold">{isRevenue ? "Recebimento" : "Pagamento"}</h2>
            {e.paidAt ? (
              <div className="space-y-3 text-sm">
                <p>{isRevenue ? "Recebido" : "Pago"} em <strong>{formatDate(e.paidAt)}</strong>.</p>
                {canEdit && <ActionButton action={unmarkPaid} fields={{ id: e.id }} label="Desfazer baixa" confirmMessage="Voltar este lançamento para em aberto?" />}
              </div>
            ) : canEdit ? (
              <PayForm id={e.id} type={e.type} accountId={e.accountId ?? ""} accounts={opts.accounts} today={toDateInput(today)} />
            ) : <p className="text-sm text-zinc-500">Em aberto{e.dueDate ? `, vence em ${formatDate(e.dueDate)}` : ""}.</p>}
          </Card>

          {isRevenue && (
            <Card className="p-5">
              <h2 className="mb-3 font-semibold">Cobrança no Asaas</h2>
              <ChargePanel
                id={e.id}
                paid={!!e.paidAt}
                configured={asaasConfigured()}
                canEdit={canEdit}
                invoiceUrl={e.boletoInvoiceUrl}
                boletoUrl={e.boletoUrl}
                pix={e.pixPayload}
                statusLabel={e.asaasStatus ? (STATUS_LABEL[e.asaasStatus] ?? e.asaasStatus) : null}
                missing={
                  !e.clientId ? "Para gerar a cobrança, escolha o cliente cadastrado no formulário e salve."
                  : !e.dueDate ? "Para gerar a cobrança, informe o vencimento no formulário e salve."
                  : e.dueDate < today ? "O vencimento já passou. Mude para hoje ou depois e salve para gerar a cobrança."
                  : null
                }
              />
            </Card>
          )}

          {siblings.length > 1 && (
            <Card className="p-5">
              <h2 className="mb-3 font-semibold">Parcelas</h2>
              <ul className="space-y-2 text-sm">
                {siblings.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-2">
                    <Link href={`/financeiro/lancamentos/${s.id}`} className={s.id === e.id ? "font-semibold" : "hover:underline"}>
                      {s.installmentNumber}/{s.installmentTotal} · {MONTHS[s.competenceMonth - 1].slice(0, 3).toLowerCase()}/{s.competenceYear}
                    </Link>
                    <span className="flex items-center gap-2"><Money cents={s.amount} /><StatusBadge entry={s} today={today} /></span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {e.importBatch && (
            <Card className="p-5 text-sm text-zinc-600">
              <h2 className="mb-1 font-semibold text-zinc-900 dark:text-zinc-100">Origem</h2>
              Importado de {e.importBatch.fileName} em {formatDate(e.importBatch.createdAt)}.
            </Card>
          )}

          {canDelete && (
            <Card className="space-y-2 p-5">
              <h2 className="font-semibold">Excluir</h2>
              <div className="flex flex-wrap gap-2">
                <ActionButton action={deleteEntry} fields={{ id: e.id, scope: "one" }} label={siblings.length > 1 ? "Excluir esta parcela" : "Excluir lançamento"} variant="danger"
                  confirmMessage={`Excluir "${entryText(e.description)}"?${e.costs.length ? " Os custos ligados continuam, sem vínculo." : ""}`} />
                {siblings.length > 1 && e.installmentNumber! < e.installmentTotal! && (
                  <ActionButton action={deleteEntry} fields={{ id: e.id, scope: "next" }} label="Excluir esta e as próximas" variant="danger"
                    confirmMessage={`Excluir a parcela ${e.installmentNumber} e todas as seguintes?`} />
                )}
              </div>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
