import Link from "next/link";
import { Brl } from "@/components/finance/money-cell";
import { db } from "@/lib/db";
import { can, requirePermission } from "@/lib/session";
import { Card } from "@/components/ui";
import { MONTHS, summarize, todayBR } from "@/lib/finance";
import { Money } from "@/components/finance/money-cell";
import { DayList } from "@/components/agenda/day-list";
import { dayItems } from "@/lib/agenda-query";
import { syncGoogleIfStale } from "@/lib/google-calendar";
import { getUrgencies } from "@/lib/urgencies";
import { getWeather } from "@/lib/weather";
import { WeatherCard } from "@/components/weather-card";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const me = await requirePermission("dashboard", "ver");
  const today = todayBR();
  const year = today.getUTCFullYear();
  const month = today.getUTCMonth() + 1;
  const todayKey = today.toISOString().slice(0, 10);
  // Google Agenda: traz as novidades antes (no máximo a cada 5 min; não trava a tela se o Google falhar).
  if (can(me, "agenda", "ver")) await syncGoogleIfStale();
  // Tudo em paralelo: tempo, urgências, financeiro e agenda.
  const [weather, urgencies, finance, agenda] = await Promise.all([
    getWeather(),
    getUrgencies(me),
    can(me, "financeiro", "ver")
      ? Promise.all([
          db.financialEntry.findMany({ where: { deletedAt: null, competenceYear: year, competenceMonth: month }, select: { type: true, amount: true, paidAt: true, dueDate: true } }),
          db.financialEntry.groupBy({ by: ["type"], where: { deletedAt: null, paidAt: null, dueDate: { lt: today } }, _sum: { amount: true }, _count: true }),
        ]).then(([m, overdue]) => ({ month: summarize(m, today), overdue }))
      : null,
    can(me, "agenda", "ver") ? dayItems(todayKey, can(me, "marketing", "ver")) : null,
  ]);
  const firstName = me.name.split(" ")[0];
  const longDay = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(today);
  const od = (t: "RECEITA" | "DESPESA") => finance?.overdue.find((o) => o.type === t);

  const card = "group rounded-2xl border border-zinc-200/80 bg-white p-5 transition-colors hover:border-brand-500 dark:border-zinc-800 dark:bg-zinc-900";
  const monthName = MONTHS[month - 1].toLowerCase();

  return (
    <>
      <section className="panel-cobalt relative mb-6 overflow-hidden rounded-3xl p-6 text-white sm:p-8">
        <div aria-hidden className="grid-lines absolute inset-0" />
        <div className="relative flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-white/70">Resumo de {monthName} {year}</p>
            <h1 className="mt-3 text-4xl font-medium tracking-tight">
              Olá, {firstName}.
              <br />
              <span className="text-white/50">Este é o mês da produtora.</span>
            </h1>
          </div>
          {finance && (
            <div className="grid grid-cols-2 gap-3 lg:w-[440px]">
              <Link href={`/financeiro/${year}/${month}`} className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur transition-colors hover:bg-white/15">
                <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-white/70">Faturamento</p>
                <p className="mt-2 text-2xl font-medium tabular-nums tracking-tight"><Brl cents={finance.month.receitas} /></p>
                <p className="mt-1 text-xs text-white/60">Custos <Brl cents={finance.month.despesas} /></p>
              </Link>
              <Link href={`/financeiro/${year}/${month}`} className="rounded-2xl bg-white p-4 text-ink-900 transition-colors hover:bg-zinc-50">
                <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-zinc-500">Saldo do mês</p>
                <p className="mt-2 text-2xl font-medium tracking-tight"><Money cents={finance.month.saldo} tone="auto" /></p>
                <p className="mt-1 text-xs text-zinc-500">Receitas menos custos</p>
              </Link>
            </div>
          )}
        </div>
      </section>

      {agenda && (
        <Card className="mb-6 p-6" data-testid="agenda-do-dia">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="eyebrow">agenda do dia</p>
              <h2 className="mt-1 text-lg font-medium capitalize tracking-tight">{longDay}</h2>
            </div>
            <Link href="/agenda" className="text-sm text-brand-600 hover:underline">Abrir agenda</Link>
          </div>
          <div className="[&_ul]:grid [&_ul]:gap-2 [&_ul]:space-y-0 sm:[&_ul]:grid-cols-2 xl:[&_ul]:grid-cols-3">
            <DayList items={agenda} empty="Nenhum compromisso para hoje." />
          </div>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
        <div className="grid content-start gap-3">
          <WeatherCard weather={weather} />
        {finance && (
          <>
            <Link href="/financeiro/a-receber?situacao=vencido" className={card}>
              <div className="flex items-center justify-between">
                <p className="eyebrow">a receber vencido</p>
                {od("RECEITA") && <span className="size-2 rounded-full bg-accent-500" aria-hidden />}
              </div>
              <p className="mt-3 text-2xl font-medium tracking-tight"><Money cents={od("RECEITA")?._sum.amount ?? 0} tone={od("RECEITA") ? "out" : undefined} /></p>
              <p className="mt-1 text-xs text-zinc-500">{od("RECEITA")?._count ?? 0} lançamento(s)</p>
            </Link>
            <Link href="/financeiro/a-pagar?situacao=vencido" className={card}>
              <div className="flex items-center justify-between">
                <p className="eyebrow">a pagar vencido</p>
                {od("DESPESA") && <span className="size-2 rounded-full bg-accent-500" aria-hidden />}
              </div>
              <p className="mt-3 text-2xl font-medium tracking-tight"><Money cents={od("DESPESA")?._sum.amount ?? 0} tone={od("DESPESA") ? "out" : undefined} /></p>
              <p className="mt-1 text-xs text-zinc-500">{od("DESPESA")?._count ?? 0} lançamento(s)</p>
            </Link>
          </>
        )}
        </div>
        <Card className="p-6" data-testid="urgencias">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="eyebrow">urgências</p>
              <h2 className="mt-1 text-lg font-medium tracking-tight">O que precisa de atenção</h2>
            </div>
            {urgencies.length > 0 && <span className="rounded-full bg-accent-50 px-2.5 py-0.5 text-xs font-medium text-accent-700">{urgencies.length}</span>}
          </div>
          {urgencies.length === 0 ? <p className="text-sm text-zinc-500">Nada urgente agora.</p> : (
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {urgencies.map((u) => (
                <li key={u.key}>
                  <Link href={u.href} className="flex items-center gap-3 py-3 hover:opacity-80">
                    <span aria-hidden className={u.level === "alta" ? "size-2.5 shrink-0 rounded-full bg-red-500" : "size-2.5 shrink-0 rounded-full bg-accent-500"} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{u.title}</span>
                      <span className="block truncate text-xs text-zinc-500">{u.detail}</span>
                    </span>
                    {u.cents != null && <Money cents={u.cents} className="text-sm" />}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
