import Link from "next/link";
import { db } from "@/lib/db";
import { MONTHS_SHORT, entryStatus, todayBR } from "@/lib/finance";
import { entryInclude } from "@/lib/finance-query";
import { formatBRL } from "@/lib/money";
import { can, type CurrentUser } from "@/lib/session";
import { formatDate, toDateInput } from "@/lib/validators";
import { Card, Input, PageHeader, Select, Button, tdClass, thClass } from "@/components/ui";
import { ActionButton } from "@/components/action-buttons";
import { markPaid } from "@/app/(app)/financeiro/actions";
import { Money, Stat } from "./money-cell";
import { StatusBadge } from "./status-badge";
import { InvoiceIssued, NfRequiredToggle, WorkForm } from "./invoice-forms";

/** Contas a receber / a pagar: tudo que está em aberto, vencidos primeiro. */
export async function OpenEntries({ me, type, sp, basePath }: { me: CurrentUser; type: "RECEITA" | "DESPESA"; sp: { q?: string; situacao?: string; conta?: string }; basePath: string }) {
  const today = todayBR();
  const in7 = new Date(today.getTime() + 7 * 86400_000);
  const q = sp.q?.trim();
  const rows = await db.financialEntry.findMany({
    where: {
      deletedAt: null, type, paidAt: null,
      ...(q && { OR: [{ description: { contains: q, mode: "insensitive" as const } }, { counterparty: { contains: q, mode: "insensitive" as const } }, { client: { name: { contains: q, mode: "insensitive" as const } } }] }),
      ...(sp.conta && { accountId: sp.conta === "sem" ? null : sp.conta }),
      ...(sp.situacao === "vencido" && { dueDate: { lt: today } }),
      ...(sp.situacao === "semana" && { dueDate: { gte: today, lte: in7 } }),
      ...(sp.situacao === "sem-data" && { dueDate: null }),
      ...(sp.situacao === "nf-pendente" && { invoiceRequired: true, invoiceIssued: { not: true } }),
    },
    include: entryInclude,
    orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { competenceYear: "asc" }, { competenceMonth: "asc" }],
    take: 500,
  });
  const clients = type === "RECEITA" && can(me, "financeiro", "criar")
    ? (await db.client.findMany({ where: { deletedAt: null, active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, tradeName: true } })).map((c) => ({ id: c.id, name: c.tradeName ?? c.name }))
    : null;
  const accounts = await db.financialAccount.findMany({ where: { deletedAt: null }, orderBy: { name: "asc" }, select: { id: true, name: true } });
  const overdue = rows.filter((r) => entryStatus(r, today) === "VENCIDO");
  const week = rows.filter((r) => r.dueDate && r.dueDate >= today && r.dueDate <= in7);
  const sum = (l: typeof rows) => l.reduce((s, r) => s + r.amount, 0);
  const isIn = type === "RECEITA";
  const canEdit = can(me, "financeiro", "editar");
  const filtered = [sp.q, sp.situacao, sp.conta].some(Boolean);

  return (
    <>
      <PageHeader title={isIn ? "Contas a receber" : "Contas a pagar"} description={isIn ? "Receitas ainda não recebidas, das mais atrasadas para as mais novas." : "Despesas ainda não pagas, das mais atrasadas para as mais novas."} />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Stat label={isIn ? "Total a receber" : "Total a pagar"} cents={sum(rows)} hint={`${rows.length} lançamento(s)${filtered ? " no filtro" : ""}`} />
        <Stat label="Vencido" cents={sum(overdue)} tone={overdue.length ? "out" : undefined} hint={`${overdue.length} lançamento(s)`} />
        <Stat label="Vence nos próximos 7 dias" cents={sum(week)} hint={`${week.length} lançamento(s)`} />
      </div>
      {clients && (
        <Card className="mb-6 p-5" data-testid="novo-trabalho">
          <h2 className="mb-3 font-medium">Novo trabalho executado</h2>
          <WorkForm clients={clients} defaultDue={toDateInput(today)} />
        </Card>
      )}
      <Card>
        <form className="grid gap-2 border-b border-zinc-200 p-3 sm:grid-cols-2 lg:grid-cols-4 dark:border-zinc-800">
          <Input name="q" defaultValue={sp.q} placeholder="Buscar descrição, cliente…" className="sm:col-span-2" />
          <Select name="situacao" defaultValue={sp.situacao ?? ""} aria-label="Situação">
            <option value="">Todos em aberto</option>
            <option value="vencido">Só vencidos</option>
            <option value="semana">Vencem em 7 dias</option>
            <option value="sem-data">Sem vencimento</option>
            {isIn && <option value="nf-pendente">NF pendente</option>}
          </Select>
          <div className="flex gap-2">
            <Select name="conta" defaultValue={sp.conta ?? ""} aria-label="Conta">
              <option value="">Todas as contas</option>
              <option value="sem">Sem conta</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </Select>
            <Button type="submit" variant="secondary">Filtrar</Button>
          </div>
          {filtered && <Link href={basePath} className="text-sm text-zinc-500 hover:underline">Limpar filtros</Link>}
        </form>
        <div className="overflow-x-auto">
          <table className={isIn ? "w-full min-w-[1080px]" : "w-full min-w-[760px]"}>
            <thead className="border-b border-zinc-200 dark:border-zinc-800">
              <tr>
                <th className={thClass}>Vencimento</th>
                <th className={thClass}>{isIn ? "Trabalho executado" : "Descrição"}</th>
                <th className={thClass}>Mês</th>
                <th className={thClass}>Conta</th>
                <th className={`${thClass} text-right`}>Valor</th>
                {isIn && <th className={thClass}>Precisa de NF?</th>}
                {isIn && <th className={thClass}>NF</th>}
                <th className={thClass}>Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {rows.length === 0 && <tr><td colSpan={isIn ? 8 : 6} className="px-4 py-10 text-center text-sm text-zinc-500">{filtered ? "Nada com esses filtros." : `Nada ${isIn ? "a receber" : "a pagar"} em aberto.`}</td></tr>}
              {rows.map((r) => (
                <tr key={r.id} data-entry={r.description} className={entryStatus(r, today) === "VENCIDO" ? "bg-red-50/50 dark:bg-red-950/20" : undefined}>
                  <td className={`${tdClass} whitespace-nowrap`}>{formatDate(r.dueDate) || <span className="text-zinc-400">Sem data</span>}</td>
                  <td className={tdClass}>
                    <Link href={`/financeiro/lancamentos/${r.id}`} className="font-medium hover:underline">{r.description}</Link>
                    {(r.client?.name || r.counterparty) && <p className="text-xs text-zinc-500">{r.client?.name ?? r.counterparty}</p>}
                  </td>
                  <td className={tdClass}><Link href={`/financeiro/${r.competenceYear}/${r.competenceMonth}`} className="text-zinc-600 hover:underline">{MONTHS_SHORT[r.competenceMonth - 1]}/{r.competenceYear}</Link></td>
                  <td className={`${tdClass} text-zinc-600`}>{r.account?.name ?? "—"}</td>
                  <td className={`${tdClass} text-right`}><Money cents={r.amount} tone={isIn ? undefined : "out"} /></td>
                  {isIn && <td className={tdClass}><NfRequiredToggle id={r.id} value={r.invoiceRequired} disabled={!canEdit} /></td>}
                  {isIn && (
                    <td className={tdClass}>
                      {r.invoiceRequired || r.invoiceIssued ? <InvoiceIssued id={r.id} number={r.invoiceNumber} issued={!!r.invoiceIssued} disabled={!canEdit} /> : <span className="text-xs text-zinc-400">Não precisa</span>}
                    </td>
                  )}
                  <td className={tdClass}>
                    <div className="flex items-center gap-2">
                      <StatusBadge entry={r} today={today} />
                      {canEdit && <ActionButton action={markPaid} fields={{ id: r.id, paidAt: toDateInput(today) }} label={isIn ? "Recebi hoje" : "Paguei hoje"} pendingText="…" />}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length === 500 && <p className="border-t border-zinc-200 px-4 py-2 text-xs text-zinc-500 dark:border-zinc-800">Mostrando os 500 primeiros. Use os filtros para ver o resto. Total exibido: {formatBRL(sum(rows))}.</p>}
      </Card>
    </>
  );
}
