import Link from "next/link";
import { Brl } from "@/components/finance/money-cell";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, Download, Plus } from "lucide-react";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { MONTHS, addMonths, entryStatus, entryText, summarize, todayBR } from "@/lib/finance";
import { entryInclude, parseYear } from "@/lib/finance-query";
import { can, requirePermission } from "@/lib/session";
import { formatDate, toDateInput } from "@/lib/validators";
import { Button, Card, Input, PageHeader, Select, tdClass, thClass } from "@/components/ui";
import { ActionButton } from "@/components/action-buttons";
import { Money, Stat } from "@/components/finance/money-cell";
import { StatusBadge } from "@/components/finance/status-badge";
import { markPaid } from "../../actions";

type Entry = Prisma.FinancialEntryGetPayload<{ include: typeof entryInclude }>;
type Filters = { q?: string; status?: string; conta?: string; tipo?: string };

export async function generateMetadata({ params }: { params: Promise<{ ano: string; mes: string }> }) {
  const { ano, mes } = await params;
  return { title: `${MONTHS[Number(mes) - 1] ?? "Mês"} ${ano}` };
}

export default async function MonthPage({ params, searchParams }: { params: Promise<{ ano: string; mes: string }>; searchParams: Promise<Filters> }) {
  const me = await requirePermission("financeiro", "ver");
  const { ano, mes } = await params;
  const year = parseYear(ano);
  const month = Number(mes);
  if (!year || !Number.isInteger(month) || month < 1 || month > 12) notFound();
  const sp = await searchParams;
  const today = todayBR();

  const [all, accounts] = await Promise.all([
    db.financialEntry.findMany({
      where: { deletedAt: null, competenceYear: year, competenceMonth: month },
      include: entryInclude,
      orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
    }),
    db.financialAccount.findMany({ where: { deletedAt: null }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const totals = summarize(all, today);

  const q = sp.q?.trim().toLowerCase();
  const match = (e: Entry) =>
    (!q || [e.description, e.counterparty, e.client?.name, e.notes].some((t) => t?.toLowerCase().includes(q))) &&
    (!sp.status || entryStatus(e, today) === sp.status) &&
    (!sp.conta || (sp.conta === "sem" ? !e.accountId : e.accountId === sp.conta)) &&
    (!sp.tipo || e.type === sp.tipo);
  const shown = all.filter(match);
  const filtered = [sp.q, sp.status, sp.conta, sp.tipo].some(Boolean);

  // Monta as linhas no formato da planilha: receita e, ao lado, os custos ligados a ela.
  const ids = new Set(shown.map((e) => e.id));
  const costsOf = new Map<string, Entry[]>();
  for (const e of shown) if (e.type === "DESPESA" && e.parentId && ids.has(e.parentId)) costsOf.set(e.parentId, [...(costsOf.get(e.parentId) ?? []), e]);
  const lines: { revenue?: Entry; cost?: Entry }[] = [];
  for (const e of shown) {
    if (e.type === "RECEITA") {
      const costs = costsOf.get(e.id) ?? [];
      lines.push({ revenue: e, cost: costs[0] });
      for (const c of costs.slice(1)) lines.push({ cost: c });
    } else if (!e.parentId || !ids.has(e.parentId)) lines.push({ cost: e });
  }

  const prev = addMonths(year, month, -1);
  const next = addMonths(year, month, 1);
  const competence = `${year}-${String(month).padStart(2, "0")}`;
  const canEdit = can(me, "financeiro", "editar");
  const todayStr = toDateInput(today);
  const shownTotals = summarize(shown, today);

  const statusCell = (e: Entry) => (
    <div className="flex items-center gap-2">
      <StatusBadge entry={e} today={today} />
      {canEdit && !e.paidAt && (
        <ActionButton action={markPaid} fields={{ id: e.id, paidAt: todayStr }} label={e.type === "RECEITA" ? "Recebi hoje" : "Paguei hoje"} pendingText="…" />
      )}
    </div>
  );

  return (
    <>
      <div className="mb-2 text-sm"><Link href={`/financeiro/${year}`} className="text-zinc-500 hover:underline">← Financeiro {year}</Link></div>
      <PageHeader
        title={`${MONTHS[month - 1]} ${year}`}
        description="Lançamentos com competência neste mês."
        actions={
          <>
            <Link href={`/financeiro/${prev.year}/${prev.month}`} aria-label="Mês anterior"><Button variant="secondary"><ChevronLeft className="size-4" />{MONTHS[prev.month - 1]}</Button></Link>
            <Link href={`/financeiro/${next.year}/${next.month}`} aria-label="Próximo mês"><Button variant="secondary">{MONTHS[next.month - 1]}<ChevronRight className="size-4" /></Button></Link>
            {can(me, "financeiro", "exportar") && <a href={`/api/financeiro/csv?ano=${year}&mes=${month}`} aria-label="Exportar CSV do mês"><Button variant="secondary"><Download className="size-4" />CSV</Button></a>}
            {can(me, "financeiro", "criar") && <Link href={`/financeiro/lancamentos/novo?competencia=${competence}`}><Button><Plus className="size-4" />Novo lançamento</Button></Link>}
          </>
        }
      />
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total faturamento" cents={totals.receitas} hint={<>Recebido <Brl cents={totals.recebido} /></>} />
        <Stat label="Total custos" cents={totals.despesas} hint={<>Pago <Brl cents={totals.pago} /></>} />
        <Stat label="Saldo" cents={totals.saldo} tone="auto" />
        <Stat label="Em aberto" cents={totals.aReceber - totals.aPagar} tone="auto" hint={<>Receber <Brl cents={totals.aReceber} /> · Pagar <Brl cents={totals.aPagar} /></>} />
      </div>
      <Card>
        <form className="grid gap-2 border-b border-zinc-200 p-3 sm:grid-cols-2 lg:grid-cols-5 dark:border-zinc-800">
          <Input name="q" defaultValue={sp.q} placeholder="Buscar descrição, cliente…" className="sm:col-span-2" />
          <Select name="tipo" defaultValue={sp.tipo ?? ""} aria-label="Tipo">
            <option value="">Receitas e despesas</option>
            <option value="RECEITA">Só receitas</option>
            <option value="DESPESA">Só despesas</option>
          </Select>
          <Select name="status" defaultValue={sp.status ?? ""} aria-label="Status">
            <option value="">Todos os status</option>
            <option value="PAGO">Pago/recebido</option>
            <option value="ABERTO">Em aberto</option>
            <option value="VENCIDO">Vencido</option>
          </Select>
          <div className="flex gap-2">
            <Select name="conta" defaultValue={sp.conta ?? ""} aria-label="Conta">
              <option value="">Todas as contas</option>
              <option value="sem">Sem conta</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </Select>
            <Button type="submit" variant="secondary">Filtrar</Button>
          </div>
          {filtered && <Link href={`/financeiro/${year}/${month}`} className="text-sm text-zinc-500 hover:underline sm:col-span-2">Limpar filtros</Link>}
        </form>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px]">
            <thead className="border-b border-zinc-200 dark:border-zinc-800">
              <tr>
                <th className={thClass}>Data</th>
                <th className={thClass}>Cliente / descrição</th>
                <th className={`${thClass} text-right`}>Receita</th>
                <th className={thClass}>Despesa</th>
                <th className={`${thClass} text-right`}>Saída</th>
                <th className={thClass}>Conta</th>
                <th className={thClass}>NF</th>
                <th className={thClass}>Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {lines.length === 0 && (
                <tr><td colSpan={8} className="px-4 py-10 text-center text-sm text-zinc-500">{filtered ? "Nenhum lançamento com esses filtros." : "Nenhum lançamento neste mês."}</td></tr>
              )}
              {lines.map(({ revenue: r, cost: c }) => {
                const main = r ?? c!;
                return (
                  <tr key={(r?.id ?? "") + (c?.id ?? "")} className={entryStatus(main, today) === "VENCIDO" ? "bg-red-50/50 dark:bg-red-950/20" : undefined}>
                    <td className={`${tdClass} whitespace-nowrap text-zinc-600`}>{formatDate(main.paidAt ?? main.dueDate) || "—"}</td>
                    <td className={tdClass}>
                      {r ? (
                        <Link href={`/financeiro/lancamentos/${r.id}`} className="font-medium hover:underline">{r.client?.name ?? entryText(r.description)}</Link>
                      ) : c?.parent ? (
                        <span className="text-zinc-400">↳ {entryText(c.parent.description)}</span>
                      ) : <span className="text-zinc-400">—</span>}
                      {r?.client && r.client.name !== entryText(r.description) && <p className="text-xs text-zinc-500">{entryText(r.description)}</p>}
                    </td>
                    <td className={`${tdClass} text-right`}>{r && <Money cents={r.amount} />}</td>
                    <td className={tdClass}>{c && <Link href={`/financeiro/lancamentos/${c.id}`} className="hover:underline">{c.description}</Link>}</td>
                    <td className={`${tdClass} text-right`}>{c && <Money cents={c.amount} tone="out" />}</td>
                    <td className={`${tdClass} text-zinc-600`}>{main.account?.name ?? "—"}</td>
                    <td className={tdClass}>{r?.invoiceIssued == null ? "—" : r.invoiceIssued ? "Sim" : "Não"}</td>
                    <td className={tdClass}>
                      {r && statusCell(r)}
                      {c && (!r || c.paidAt?.getTime() !== r.paidAt?.getTime()) && <div className={r ? "mt-1" : ""}>{statusCell(c)}</div>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {lines.length > 0 && (
              <tfoot className="border-t-2 border-zinc-200 text-sm font-semibold dark:border-zinc-700">
                <tr>
                  <td className={tdClass} colSpan={2}>{filtered ? "Total filtrado" : "Total fat / Total cust"}</td>
                  <td className={`${tdClass} text-right`}><Money cents={shownTotals.receitas} /></td>
                  <td className={tdClass} />
                  <td className={`${tdClass} text-right`}><Money cents={shownTotals.despesas} tone="out" /></td>
                  <td className={tdClass} colSpan={3}>Saldo <Money cents={shownTotals.saldo} tone="auto" className="ml-1" /></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </Card>
    </>
  );
}
