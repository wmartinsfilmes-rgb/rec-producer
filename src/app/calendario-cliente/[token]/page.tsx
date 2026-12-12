import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import { db } from "@/lib/db";
import { MONTHS, todayBR } from "@/lib/finance";
import { POST_FORMAT_LABELS, dayBR, toLocalDateTimeInput } from "@/lib/marketing";
import { clientePodeMudar, LEGENDA_MAX, perfilDoLink } from "@/lib/calendario-compartilhado";
import { AlterarPostCliente } from "@/components/marketing/alterar-post-cliente";
import { SugerirPostCliente } from "@/components/marketing/sugerir-post-cliente";
import { cn } from "@/lib/utils";

// Página aberta pelo cliente, sem login: só a pauta do perfil dono do link, sem nada interno do sistema.
export const metadata = { title: "Calendário de postagens", robots: { index: false, follow: false }, referrer: "no-referrer" };

const WEEK = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
/** Para o cliente, as etapas internas viram três situações simples. */
const SITUACAO = {
  IDEIA: { label: "Em preparação", chip: "bg-zinc-100 text-zinc-700", badge: "bg-zinc-100 text-zinc-700" },
  PRODUCAO: { label: "Em preparação", chip: "bg-zinc-100 text-zinc-700", badge: "bg-zinc-100 text-zinc-700" },
  AGENDADO: { label: "Agendado", chip: "bg-brand-50 text-brand-700", badge: "bg-brand-50 text-brand-700" },
  PUBLICADO: { label: "Publicado", chip: "bg-emerald-50 text-emerald-700", badge: "bg-emerald-50 text-emerald-700" },
} as const;
const time = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
const dayLong = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const pad = (n: number) => String(n).padStart(2, "0");

export default async function CalendarioCliente({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ mes?: string }> }) {
  const [{ token }, sp] = await Promise.all([params, searchParams]);
  const conta = await perfilDoLink(token);
  if (!conta) notFound();
  const today = todayBR();
  const m = sp.mes?.match(/^(\d{4})-(\d{2})$/);
  const year = m ? +m[1] : today.getUTCFullYear();
  const month = m && +m[2] >= 1 && +m[2] <= 12 ? +m[2] : today.getUTCMonth() + 1;
  const start = new Date(Date.UTC(year, month - 1, 1, 3));
  const end = new Date(Date.UTC(year, month, 1, 3));
  const posts = await db.socialPost.findMany({
    where: { deletedAt: null, clientId: conta.clientId, scheduledAt: { gte: start, lt: end } },
    orderBy: { scheduledAt: "asc" },
    select: { id: true, title: true, format: true, status: true, scheduledAt: true, caption: true, link: true, zernioStatus: true, sugeridoPeloCliente: true, media: { orderBy: { position: "asc" }, select: { id: true, kind: true } } },
  });
  const byDay = new Map<string, typeof posts>();
  for (const p of posts) {
    const k = dayBR(p.scheduledAt!);
    byDay.set(k, [...(byDay.get(k) ?? []), p]);
  }
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const cells: (number | null)[] = [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const prev = month === 1 ? `${year - 1}-12` : `${year}-${pad(month - 1)}`;
  const next = month === 12 ? `${year + 1}-01` : `${year}-${pad(month + 1)}`;
  const todayKey = today.toISOString().slice(0, 10);
  const base = `/calendario-cliente/${token}`;
  const midia = (id: string) => `/api/calendario-cliente/${token}/midia/${id}`;
  // dia sugerido no formulário: amanhã, se cair no mês aberto; senão, o dia 1 do mês
  const amanha = new Date(today.getTime() + 86400_000).toISOString().slice(0, 10);
  const diaPadrao = amanha.startsWith(`${year}-${pad(month)}`) ? amanha : `${year}-${pad(month)}-01`;
  const quem = conta.client ? conta.client.tradeName ?? conta.client.name : null;

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 [color-scheme:light]">
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Image src="/brand/logo-horizontal.png" alt="REC Producer" width={160} height={40} className="mb-6 h-9 w-auto" />
          <p className="eyebrow">Calendário de postagens</p>
          <h1 className="mt-1 text-2xl font-medium">@{conta.username}{quem && <span className="text-zinc-500"> · {quem}</span>}</h1>
          <p className="mt-1 text-sm text-zinc-500">{posts.length} {posts.length === 1 ? "post previsto" : "posts previstos"} em {MONTHS[month - 1].toLowerCase()} de {year}.</p>
          {conta.shareAllowEdit && <p className="mt-2 text-sm text-zinc-600">Você pode sugerir posts novos e mudar o dia, a hora e o texto dos posts que ainda não foram enviados ao Instagram.</p>}
        </div>
      </header>
      {conta.shareAllowEdit && <div className="mb-6"><SugerirPostCliente token={token} diaPadrao={diaPadrao} max={LEGENDA_MAX} /></div>}

      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white" data-testid="calendario-cliente">
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
          <Link href={`${base}?mes=${prev}`} aria-label="Mês anterior" className="rounded-lg p-1.5 hover:bg-zinc-100"><ChevronLeft className="size-4" /></Link>
          <h2 className="font-medium">{MONTHS[month - 1]} de {year}</h2>
          <Link href={`${base}?mes=${next}`} aria-label="Próximo mês" className="rounded-lg p-1.5 hover:bg-zinc-100"><ChevronRight className="size-4" /></Link>
        </div>
        <div className="hidden sm:block">
          <div className="grid grid-cols-7 border-b border-zinc-200">
            {WEEK.map((d) => <p key={d} className="eyebrow px-2 py-2 text-center">{d}</p>)}
          </div>
          <div className="grid grid-cols-7">
            {cells.map((d, i) => {
              const key = d ? `${year}-${pad(month)}-${pad(d)}` : "";
              const list = d ? byDay.get(key) ?? [] : [];
              return (
                <div key={i} className={cn("min-h-24 border-b border-r border-zinc-100 p-1.5", !d && "bg-zinc-50/60", (i + 1) % 7 === 0 && "border-r-0")}>
                  {d && (
                    <>
                      <span className={cn("mb-1 grid size-6 place-items-center rounded-full text-xs", key === todayKey ? "bg-accent-500 font-medium text-white" : "text-zinc-500")}>{d}</span>
                      <ul className="space-y-1">
                        {list.map((p) => (
                          <li key={p.id}>
                            <a href={`#post-${p.id}`} title={p.title} className={cn("block truncate rounded-md px-1.5 py-1 text-[11px] leading-tight hover:opacity-80", SITUACAO[p.status].chip)}>
                              <span className="font-mono">{time.format(p.scheduledAt!)}</span> {POST_FORMAT_LABELS[p.format]} · {p.title}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <section className="mt-8 space-y-4">
        {posts.map((p) => (
          <article key={p.id} id={`post-${p.id}`} className="scroll-mt-6 rounded-xl border border-zinc-200 bg-white p-4 sm:p-6" data-testid="post-cliente">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-medium">{cap(dayLong.format(new Date(`${dayBR(p.scheduledAt!)}T00:00:00Z`)))}</span>
              <span className="font-mono text-zinc-500">{time.format(p.scheduledAt!)}</span>
              <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-xs text-zinc-700">{POST_FORMAT_LABELS[p.format]}</span>
              <span className={cn("rounded-md px-2 py-0.5 text-xs", SITUACAO[p.status].badge)}>{SITUACAO[p.status].label}</span>
              {p.sugeridoPeloCliente && <span className="rounded-md bg-accent-50 px-2 py-0.5 text-xs text-accent-700">Sugestão sua</span>}
            </div>
            <h3 className="mt-2 text-lg font-medium">{p.title}</h3>
            {p.media.length > 0 && (
              <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                {p.media.map((md) =>
                  md.kind === "VIDEO" ? (
                    <video key={md.id} src={midia(md.id)} controls preload="metadata" playsInline className="h-72 max-w-full shrink-0 rounded-lg bg-black" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={md.id} src={midia(md.id)} alt="" loading="lazy" className="h-72 max-w-full shrink-0 rounded-lg object-cover" />
                  ),
                )}
              </div>
            )}
            {p.caption ? <p className="mt-3 whitespace-pre-line text-sm text-zinc-700">{p.caption}</p> : <p className="mt-3 text-sm text-zinc-400">Legenda ainda não escrita.</p>}
            {p.status === "PUBLICADO" && p.link && (
              <a href={p.link} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline">Ver no Instagram <ExternalLink className="size-3.5" /></a>
            )}
            {conta.shareAllowEdit && (clientePodeMudar(p) ? (
              <AlterarPostCliente token={token} id={p.id} data={toLocalDateTimeInput(p.scheduledAt).slice(0, 10)} hora={toLocalDateTimeInput(p.scheduledAt).slice(11, 16)} legenda={p.caption ?? ""} max={LEGENDA_MAX} podeExcluir={p.sugeridoPeloCliente} />
            ) : p.status !== "PUBLICADO" && <p className="mt-3 text-xs text-zinc-500">Já enviado ao Instagram: para mudar, fale com a REC Producer.</p>)}
          </article>
        ))}
        {!posts.length && <p className="rounded-xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500">Nenhum post previsto para este mês.</p>}
      </section>
      <p className="mt-10 text-xs text-zinc-500">Página de acompanhamento enviada pela REC Producer. As datas e legendas podem mudar até a publicação.</p>
    </main>
    </div>
  );
}
