import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { db } from "@/lib/db";
import { EVENT_KIND_CHIP, EVENT_KIND_LABELS, timeBR } from "@/lib/agenda";
import { dayItems } from "@/lib/agenda-query";
import { MONTHS, todayBR } from "@/lib/finance";
import { dayBR } from "@/lib/marketing";
import { can, requirePermission } from "@/lib/session";
import { cn } from "@/lib/utils";
import { Alert, Button, Card, PageHeader } from "@/components/ui";
import { DayList } from "@/components/agenda/day-list";
import { GoogleCard } from "@/components/agenda/google-card";
import { getGoogleCalendar, googleConfigured, syncGoogleIfStale } from "@/lib/google-calendar";

const GOOGLE_MSG: Record<string, { tone: "success" | "error"; text: string }> = {
  conectado: { tone: "success", text: "Google Agenda conectado. Os compromissos já estão sincronizados." },
  cancelado: { tone: "error", text: "A conexão com o Google foi cancelada." },
  estado: { tone: "error", text: "A conexão expirou. Clique em Conectar Google Agenda de novo." },
  permissao: { tone: "error", text: "Faltou marcar a permissão da Agenda na tela do Google. Conecte de novo e deixe a caixa marcada." },
  troca: { tone: "error", text: "O Google não aceitou a conexão. Tente de novo em instantes." },
  config: { tone: "error", text: "As chaves do Google ainda não foram cadastradas no Cloudflare." },
};

export const metadata = { title: "Agenda" };

const WEEK = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const pad = (n: number) => String(n).padStart(2, "0");
const longDay = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ mes?: string; dia?: string; google?: string }> }) {
  const me = await requirePermission("agenda", "ver");
  const sp = await searchParams;
  await syncGoogleIfStale();
  const todayKey = todayBR().toISOString().slice(0, 10);
  const m = sp.mes?.match(/^(\d{4})-(\d{2})$/);
  const year = m ? +m[1] : +todayKey.slice(0, 4);
  const month = m && +m[2] >= 1 && +m[2] <= 12 ? +m[2] : +todayKey.slice(5, 7);
  const monthKey = `${year}-${pad(month)}`;
  const selected = sp.dia && /^\d{4}-\d{2}-\d{2}$/.test(sp.dia) ? sp.dia : todayKey.startsWith(monthKey) ? todayKey : `${monthKey}-01`;
  const start = new Date(Date.UTC(year, month - 1, 1, 3));
  const end = new Date(Date.UTC(year, month, 1, 3));
  const [events, items, gcal] = await Promise.all([
    db.event.findMany({ where: { deletedAt: null, startsAt: { gte: start, lt: end } }, orderBy: [{ allDay: "desc" }, { startsAt: "asc" }] }),
    dayItems(selected, can(me, "marketing", "ver")),
    getGoogleCalendar(),
  ]);
  const byDay = new Map<string, typeof events>();
  for (const e of events) {
    const k = dayBR(e.startsAt);
    byDay.set(k, [...(byDay.get(k) ?? []), e]);
  }
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const cells: (number | null)[] = [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const prev = month === 1 ? `${year - 1}-12` : `${year}-${pad(month - 1)}`;
  const next = month === 12 ? `${year + 1}-01` : `${year}-${pad(month + 1)}`;
  const canCreate = can(me, "agenda", "criar");
  const [sy, sm, sd] = selected.split("-").map(Number);

  return (
    <>
      <PageHeader
        eyebrow="Agenda"
        title="Agenda"
        description="Gravações, reuniões, entregas e visitas da produtora."
        actions={
          <>
            {!todayKey.startsWith(monthKey) || selected !== todayKey ? <Link href="/agenda"><Button variant="secondary">Hoje</Button></Link> : null}
            {canCreate && <Link href={`/agenda/novo?data=${selected}`}><Button><Plus className="size-4" />Novo compromisso</Button></Link>}
          </>
        }
      />
      {sp.google && GOOGLE_MSG[sp.google] && <div className="mb-4"><Alert tone={GOOGLE_MSG[sp.google].tone}>{GOOGLE_MSG[sp.google].text}</Alert></div>}
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
            <Link href={`/agenda?mes=${prev}`} aria-label="Mês anterior" className="rounded-lg p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"><ChevronLeft className="size-4" /></Link>
            <h2 className="font-medium">{MONTHS[month - 1]} de {year}</h2>
            <Link href={`/agenda?mes=${next}`} aria-label="Próximo mês" className="rounded-lg p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"><ChevronRight className="size-4" /></Link>
          </div>
          <div className="grid grid-cols-7 border-b border-zinc-200 dark:border-zinc-800">
            {WEEK.map((d) => <p key={d} className="eyebrow px-2 py-2 text-center">{d}</p>)}
          </div>
          <div className="grid grid-cols-7">
            {cells.map((d, i) => {
              const key = d ? `${monthKey}-${pad(d)}` : "";
              const list = d ? byDay.get(key) ?? [] : [];
              return d ? (
                <Link
                  key={i}
                  href={`/agenda?mes=${monthKey}&dia=${key}`}
                  data-day={key}
                  className={cn("block min-h-24 border-b border-r border-zinc-100 p-1.5 transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/40", (i + 1) % 7 === 0 && "border-r-0", key === selected && "bg-brand-50/60 dark:bg-brand-700/10")}
                >
                  <span className={cn("mb-1 grid size-6 place-items-center rounded-full text-xs", key === todayKey ? "bg-accent-500 font-medium text-white" : "text-zinc-500")}>{d}</span>
                  <ul className="space-y-1">
                    {list.slice(0, 3).map((e) => (
                      <li key={e.id} className={cn("truncate rounded-md px-1.5 py-0.5 text-[11px] leading-tight", EVENT_KIND_CHIP[e.kind])} title={`${e.title} · ${EVENT_KIND_LABELS[e.kind]}`}>
                        {!e.allDay && <span className="font-mono">{timeBR(e.startsAt)} </span>}{e.title}
                      </li>
                    ))}
                    {list.length > 3 && <li className="px-1.5 text-[11px] text-zinc-500">+{list.length - 3} mais</li>}
                  </ul>
                </Link>
              ) : (
                <div key={i} className={cn("min-h-24 border-b border-r border-zinc-100 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-900/40", (i + 1) % 7 === 0 && "border-r-0")} />
              );
            })}
          </div>
        </Card>
        <div className="space-y-4">
          <Card className="p-5">
            <p className="eyebrow">{selected === todayKey ? "Hoje" : "Dia selecionado"}</p>
            <h2 className="mb-4 mt-1 text-lg font-medium capitalize">{longDay.format(new Date(Date.UTC(sy, sm - 1, sd)))}</h2>
            <DayList items={items} empty="Nada marcado para este dia." />
            {canCreate && <Link href={`/agenda/novo?data=${selected}`} className="mt-4 inline-block text-sm text-brand-600 hover:underline">+ Marcar neste dia</Link>}
          </Card>
          <GoogleCard configured={googleConfigured()} conn={gcal} canEdit={can(me, "agenda", "editar")} />
        </div>
      </div>
    </>
  );
}
