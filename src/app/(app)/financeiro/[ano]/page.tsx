import Link from "next/link";
import { Brl } from "@/components/finance/money-cell";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, Download, Plus } from "lucide-react";
import { db } from "@/lib/db";
import { MONTHS, MONTHS_SHORT, summarize, todayBR } from "@/lib/finance";
import { parseYear, yearsWithEntries } from "@/lib/finance-query";
import { can, requirePermission } from "@/lib/session";
import { Button, Card, PageHeader } from "@/components/ui";
import { MonthChart } from "@/components/finance/month-chart";
import { Money, Stat } from "@/components/finance/money-cell";

export async function generateMetadata({ params }: { params: Promise<{ ano: string }> }) {
  return { title: `Financeiro ${(await params).ano}` };
}

export default async function YearPage({ params }: { params: Promise<{ ano: string }> }) {
  const me = await requirePermission("financeiro", "ver");
  const year = parseYear((await params).ano);
  if (!year) notFound();
  const today = todayBR();
  // Cartão do mês: mês corrente no ano atual; dezembro em anos passados; janeiro em anos futuros.
  const featuredMonth = today.getUTCFullYear() === year ? today.getUTCMonth() + 1 : year < today.getUTCFullYear() ? 12 : 1;
  const [entries, years, lastYearMonth] = await Promise.all([
    db.financialEntry.findMany({ where: { deletedAt: null, competenceYear: year }, select: { type: true, amount: true, paidAt: true, dueDate: true, competenceMonth: true } }),
    yearsWithEntries(),
    db.financialEntry.aggregate({ where: { deletedAt: null, type: "RECEITA", competenceYear: year - 1, competenceMonth: featuredMonth }, _sum: { amount: true }, _count: true }),
  ]);
  const total = summarize(entries, today);
  const months = MONTHS.map((name, i) => ({ name, month: i + 1, ...summarize(entries.filter((e) => e.competenceMonth === i + 1), today), count: entries.filter((e) => e.competenceMonth === i + 1).length }));
  const currentMonth = today.getUTCFullYear() === year ? today.getUTCMonth() + 1 : null;
  const featured = months[featuredMonth - 1];
  // Comparação com o mesmo mês do ano anterior (faturamento).
  const lastYearCents = lastYearMonth._sum.amount ?? 0;
  const change = lastYearCents > 0 ? Math.round(((featured.receitas - lastYearCents) / lastYearCents) * 100) : null;
  const allYears = [...new Set([...years, year, today.getUTCFullYear()])].sort();

  return (
    <>
      <PageHeader
        title={`Financeiro ${year}`}
        description="Faturamento, custos e saldo de cada mês, como na planilha de controle."
        actions={
          <>
            {can(me, "financeiro", "exportar") && <a href={`/api/financeiro/csv?ano=${year}`}><Button variant="secondary"><Download className="size-4" />Exportar CSV</Button></a>}
            {can(me, "financeiro", "criar") && <Link href={`/financeiro/lancamentos/novo?competencia=${year}-${String(currentMonth ?? 1).padStart(2, "0")}`}><Button><Plus className="size-4" />Novo lançamento</Button></Link>}
          </>
        }
      />
      <nav aria-label="Anos" className="mb-4 flex flex-wrap items-center gap-1">
        <Link href={`/financeiro/${year - 1}`} className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Ano anterior"><ChevronLeft className="size-4" /></Link>
        {allYears.map((y) => (
          <Link key={y} href={`/financeiro/${y}`} aria-current={y === year ? "page" : undefined}
            className={y === year ? "rounded-md bg-brand-600 px-3 py-1 text-sm font-medium text-white" : "rounded-md px-3 py-1 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"}>{y}</Link>
        ))}
        <Link href={`/financeiro/${year + 1}`} className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Próximo ano"><ChevronRight className="size-4" /></Link>
      </nav>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Faturamento no ano" cents={total.receitas} hint={<>Recebido <Brl cents={total.recebido} /></>} />
        <Stat label={`Faturamento em ${featured.name}`} cents={featured.receitas} hint={<>Recebido <Brl cents={featured.recebido} /></>} />
        <Stat label={`${featured.name} de ${year - 1}`} cents={lastYearCents}
          hint={!lastYearMonth._count ? `Sem lançamentos em ${featured.name.toLowerCase()} de ${year - 1}`
            : change === null ? `Sem faturamento em ${featured.name.toLowerCase()} de ${year - 1}`
            : <span className={change >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}>
                {featured.name} de {year}: {change === 0 ? "igual" : `${Math.abs(change).toLocaleString("pt-BR")}% ${change > 0 ? "acima" : "abaixo"}`}
              </span>} />
        <Stat label="A receber" cents={total.aReceber} hint={total.vencidoReceber ? <><Brl cents={total.vencidoReceber} /> vencido</> : "Nada vencido"} />
      </div>

      {entries.length > 0 && (
        <Card className="mb-6 p-4">
          <h2 className="mb-2 text-sm font-semibold">Faturamento e custos por mês</h2>
          <MonthChart data={months.map((m) => ({ label: MONTHS_SHORT[m.month - 1], receitas: m.receitas / 100, despesas: m.despesas / 100 }))} />
        </Card>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {months.map((m) => (
          <Link key={m.month} href={`/financeiro/${year}/${m.month}`}
            className={`group rounded-xl border bg-white p-4 shadow-sm transition hover:border-brand-600 dark:bg-zinc-900 ${m.month === currentMonth ? "border-brand-600 ring-1 ring-brand-600" : "border-zinc-200 dark:border-zinc-800"}`}>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-semibold">{m.name}</h3>
              <span className="text-xs text-zinc-500">{m.count ? `${m.count} lançamento${m.count > 1 ? "s" : ""}` : "Sem lançamentos"}</span>
            </div>
            <dl className="space-y-1 text-sm">
              <div className="flex justify-between"><dt className="text-zinc-500">Faturamento</dt><dd><Money cents={m.receitas} /></dd></div>
              <div className="flex justify-between"><dt className="text-zinc-500">Custos</dt><dd><Money cents={m.despesas} /></dd></div>
              <div className="flex justify-between border-t border-zinc-100 pt-1 font-semibold dark:border-zinc-800"><dt>Saldo</dt><dd><Money cents={m.saldo} tone="auto" /></dd></div>
              {(m.vencidoReceber > 0 || m.vencidoPagar > 0) && (
                <div className="pt-1 text-xs text-red-700 dark:text-red-400">
                  {m.vencidoReceber > 0 && <p><Brl cents={m.vencidoReceber} /> a receber vencido</p>}
                  {m.vencidoPagar > 0 && <p><Brl cents={m.vencidoPagar} /> a pagar vencido</p>}
                </div>
              )}
            </dl>
          </Link>
        ))}
      </div>
    </>
  );
}
