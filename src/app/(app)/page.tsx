import Link from "next/link";
import { db } from "@/lib/db";
import { can, requirePermission } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { formatDateTime } from "@/lib/utils";
import { MONTHS, summarize, todayBR } from "@/lib/finance";
import { formatBRL } from "@/lib/money";
import { Money } from "@/components/finance/money-cell";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const me = await requirePermission("dashboard", "ver");
  const seeAll = can(me, "configuracoes", "ver");
  const activity = await db.activityLog.findMany({
    where: seeAll ? {} : { userId: me.id },
    orderBy: { createdAt: "desc" },
    take: 8,
    include: { user: { select: { name: true } } },
  });
  const firstName = me.name.split(" ")[0];
  const today = todayBR();
  const year = today.getUTCFullYear();
  const month = today.getUTCMonth() + 1;
  const finance = can(me, "financeiro", "ver")
    ? await Promise.all([
        db.financialEntry.findMany({ where: { deletedAt: null, competenceYear: year, competenceMonth: month }, select: { type: true, amount: true, paidAt: true, dueDate: true } }),
        db.financialEntry.groupBy({ by: ["type"], where: { deletedAt: null, paidAt: null, dueDate: { lt: today } }, _sum: { amount: true }, _count: true }),
      ]).then(([m, overdue]) => ({ month: summarize(m, today), overdue }))
    : null;
  const od = (t: "RECEITA" | "DESPESA") => finance?.overdue.find((o) => o.type === t);

  return (
    <>
      <PageHeader title={`Olá, ${firstName}`} description="Resumo do mês. Indicadores de campanhas, produções e tarefas entram aqui quando esses módulos forem entregues." />
      {finance && (
        <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link href={`/financeiro/${year}/${month}`} className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm hover:border-brand-600 dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Faturamento de {MONTHS[month - 1].toLowerCase()}</p>
            <p className="mt-1 text-xl font-semibold"><Money cents={finance.month.receitas} /></p>
            <p className="text-xs text-zinc-500">Custos {formatBRL(finance.month.despesas)}</p>
          </Link>
          <Link href={`/financeiro/${year}/${month}`} className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm hover:border-brand-600 dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Saldo do mês</p>
            <p className="mt-1 text-xl font-semibold"><Money cents={finance.month.saldo} tone="auto" /></p>
          </Link>
          <Link href="/financeiro/a-receber?situacao=vencido" className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm hover:border-brand-600 dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">A receber vencido</p>
            <p className="mt-1 text-xl font-semibold"><Money cents={od("RECEITA")?._sum.amount ?? 0} tone={od("RECEITA") ? "out" : undefined} /></p>
            <p className="text-xs text-zinc-500">{od("RECEITA")?._count ?? 0} lançamento(s)</p>
          </Link>
          <Link href="/financeiro/a-pagar?situacao=vencido" className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm hover:border-brand-600 dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">A pagar vencido</p>
            <p className="mt-1 text-xl font-semibold"><Money cents={od("DESPESA")?._sum.amount ?? 0} tone={od("DESPESA") ? "out" : undefined} /></p>
            <p className="text-xs text-zinc-500">{od("DESPESA")?._count ?? 0} lançamento(s)</p>
          </Link>
        </div>
      )}
      <Card className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold">{seeAll ? "Atividade recente no sistema" : "Sua atividade recente"}</h2>
          {seeAll && <Link href="/configuracoes/atividades" className="text-sm text-brand-600 hover:underline">Ver tudo</Link>}
        </div>
        {activity.length === 0 ? <p className="text-sm text-zinc-500">Nenhuma atividade ainda.</p> : (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {activity.map((a) => (
              <li key={a.id} className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-sm">{a.summary}</span>
                <span className="text-xs text-zinc-500">{a.user?.name ?? "Sistema"} · {formatDateTime(a.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
