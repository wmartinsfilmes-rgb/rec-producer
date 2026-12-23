import Link from "next/link";
import { ChevronLeft, ChevronRight, Lightbulb, Paperclip, Plus } from "lucide-react";
import { db } from "@/lib/db";
import { MONTHS, todayBR } from "@/lib/finance";
import { POST_FORMAT_LABELS, POST_STATUS_LABELS, dayBR } from "@/lib/marketing";
import { can, requirePermission } from "@/lib/session";
import { cn } from "@/lib/utils";
import { Button, Card, PageHeader } from "@/components/ui";
import { contaSelecionada, perfisInstagram } from "@/lib/instagram-perfis";
import { PerfilPicker } from "@/components/marketing/perfil-picker";
import { LinkCliente } from "@/components/marketing/link-cliente";
import { ArrastarPosts } from "@/components/marketing/arrastar-posts";
import { clientePodeMudar, shareUrl } from "@/lib/calendario-compartilhado";

export const metadata = { title: "Calendário de postagens" };

const WEEK = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const CHIP: Record<string, string> = {
  IDEIA: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  PRODUCAO: "bg-accent-50 text-accent-700",
  AGENDADO: "bg-brand-50 text-brand-700 dark:bg-brand-700/20 dark:text-brand-100",
  PUBLICADO: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
};
const time = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
const pad = (n: number) => String(n).padStart(2, "0");

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ mes?: string; perfil?: string }> }) {
  const me = await requirePermission("marketing", "ver");
  const sp = await searchParams;
  const today = todayBR();
  const m = sp.mes?.match(/^(\d{4})-(\d{2})$/);
  const year = m ? +m[1] : today.getUTCFullYear();
  const month = m && +m[2] >= 1 && +m[2] <= 12 ? +m[2] : today.getUTCMonth() + 1;
  // Limites do mês no horário de Brasília (UTC−3).
  const start = new Date(Date.UTC(year, month - 1, 1, 3));
  const end = new Date(Date.UTC(year, month, 1, 3));
  // sem ?perfil: todos os perfis; senão, a pauta do Instagram conectado escolhido
  const todos = !sp.perfil || sp.perfil === "todos";
  const conta = todos ? null : await contaSelecionada(sp.perfil);
  const perfil = conta ? { clientId: conta.clientId, name: conta.label } : null;
  const byPerfil = perfil ? { clientId: perfil.clientId } : {};
  const [posts, ideas, perfis] = await Promise.all([
    db.socialPost.findMany({ where: { deletedAt: null, ...byPerfil, scheduledAt: { gte: start, lt: end } }, orderBy: { scheduledAt: "asc" }, include: { _count: { select: { media: true } } } }),
    db.socialPost.findMany({ where: { deletedAt: null, ...byPerfil, scheduledAt: null }, orderBy: { createdAt: "desc" }, take: 20 }),
    perfisInstagram(),
  ]);
  const canShare = !!conta && can(me, "marketing", "editar");
  const share = canShare ? await db.instagramAccount.findUnique({ where: { id: conta.id }, select: { shareToken: true, shareCreatedAt: true, shareAllowEdit: true } }) : null;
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
  const canCreate = can(me, "marketing", "criar");
  const canEdit = can(me, "marketing", "editar");
  const pq = conta ? `&perfil=${conta.id}` : "";
  const here = `/marketing/calendario?mes=${year}-${pad(month)}${pq}`;
  const novo = (extra: string) => `/marketing/instagram/novo?${extra}${perfil?.clientId ? `cliente=${perfil.clientId}&` : ""}voltar=${encodeURIComponent(here)}`;

  return (
    <>
      <PageHeader
        eyebrow="Marketing"
        title={perfil ? `Calendário de postagens · ${perfil.name}` : "Calendário de postagens"}
        description={canCreate ? `Clique num dia para criar o post daquela data.${canEdit ? " Arraste um post para outro dia para mudar a data." : ""} ${posts.length} ${posts.length === 1 ? "post" : "posts"} em ${MONTHS[month - 1].toLowerCase()} de ${year}.` : `${posts.length} ${posts.length === 1 ? "post" : "posts"} em ${MONTHS[month - 1].toLowerCase()} de ${year}.`}
        actions={canCreate && <Link href={novo("")}><Button><Plus className="size-4" />Novo post</Button></Link>}
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className="text-sm text-zinc-500">Perfil:</span>
        <PerfilPicker options={perfis} value={conta ? conta.id : "todos"} path="/marketing/calendario" keep={{ mes: `${year}-${pad(month)}` }} allLabel="Todos os perfis" />
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_260px]">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
            <Link href={`/marketing/calendario?mes=${prev}${pq}`} aria-label="Mês anterior" className="rounded-lg p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"><ChevronLeft className="size-4" /></Link>
            <h2 className="font-medium">{MONTHS[month - 1]} de {year}</h2>
            <Link href={`/marketing/calendario?mes=${next}${pq}`} aria-label="Próximo mês" className="rounded-lg p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"><ChevronRight className="size-4" /></Link>
          </div>
          <div className="grid grid-cols-7 border-b border-zinc-200 dark:border-zinc-800">
            {WEEK.map((d) => <p key={d} className="eyebrow px-2 py-2 text-center">{d}</p>)}
          </div>
          <ArrastarPosts className="grid grid-cols-7">
            {cells.map((d, i) => {
              const key = d ? `${year}-${pad(month)}-${pad(d)}` : "";
              const list = d ? byDay.get(key) ?? [] : [];
              return (
                <div key={i} data-day={key || undefined} className={cn("group relative min-h-28 border-b border-r border-zinc-100 p-1.5 dark:border-zinc-800", !d && "bg-zinc-50/60 dark:bg-zinc-900/40", (i + 1) % 7 === 0 && "border-r-0", d && canCreate && "hover:bg-brand-50/50 dark:hover:bg-brand-700/10", "data-alvo:bg-brand-50 data-alvo:ring-2 data-alvo:ring-inset data-alvo:ring-brand-500 dark:data-alvo:bg-brand-700/20")}>
                  {d && (
                    <>
                      {canCreate && (
                        <Link href={novo(`data=${key}&`)} draggable={false} aria-label={`Novo post em ${d}/${month}`} className="absolute inset-0" />
                      )}
                      <div className="pointer-events-none relative mb-1 flex items-center justify-between">
                        <span className={cn("grid size-6 place-items-center rounded-full text-xs", key === todayKey ? "bg-accent-500 font-medium text-white" : "text-zinc-500")}>{d}</span>
                        {canCreate && <Plus className="size-3.5 text-zinc-400 opacity-0 group-hover:opacity-100" />}
                      </div>
                      <ul className="relative space-y-1">
                        {list.map((p) => {
                          const noInstagram = p.status !== "PUBLICADO" && p.zernioStatus === "scheduled";
                          const arrasta = canEdit && (noInstagram || clientePodeMudar(p));
                          return (
                          <li key={p.id}>
                            <Link draggable={arrasta} data-post={arrasta ? p.id : undefined} data-titulo={p.title} data-no-instagram={noInstagram || undefined} href={`/marketing/instagram/${p.id}?voltar=${encodeURIComponent(here)}`} title={`${p.title} · ${POST_STATUS_LABELS[p.status]}${p.sugeridoPeloCliente ? " · sugestão do cliente" : ""}`} className={cn("flex items-center gap-1 truncate rounded-md px-1.5 py-1 text-[11px] leading-tight hover:opacity-80 data-movendo:opacity-40", arrasta && "cursor-grab active:cursor-grabbing", CHIP[p.status], p.sugeridoPeloCliente && "outline-dashed outline-1 outline-accent-400")}>
                              {p.sugeridoPeloCliente && <Lightbulb className="size-3 shrink-0 text-accent-600" aria-label="sugestão do cliente" />}
                              {p._count.media > 0 && <Paperclip className="size-3 shrink-0" aria-label="com mídia" />}
                              <span className="truncate"><span className="font-mono">{time.format(p.scheduledAt!)}</span> {POST_FORMAT_LABELS[p.format]} · {p.title}</span>
                            </Link>
                          </li>
                          );
                        })}
                      </ul>
                    </>
                  )}
                </div>
              );
            })}
          </ArrastarPosts>
        </Card>
        <div className="space-y-4">
          {conta && canShare && (
            <Card className="p-4">
              <p className="eyebrow mb-3">Compartilhar com o cliente</p>
              <LinkCliente
                accountId={conta.id}
                url={share?.shareToken ? shareUrl(share.shareToken) : null}
                podeAlterar={!!share?.shareAllowEdit}
                desde={share?.shareCreatedAt ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" }).format(share.shareCreatedAt) : null}
              />
            </Card>
          )}
          {!conta && can(me, "marketing", "editar") && perfis.length > 0 && (
            <Card className="p-4">
              <p className="eyebrow mb-2">Compartilhar com o cliente</p>
              <p className="text-sm text-zinc-500">Escolha um perfil acima para gerar o link do calendário dele.</p>
            </Card>
          )}
          <Card className="p-4">
            <p className="eyebrow mb-3">Legenda</p>
            <ul className="space-y-1.5 text-sm">
              <li className="flex items-center gap-2"><Lightbulb className="size-3 text-accent-600" />Sugestão do cliente</li>
              {Object.entries(POST_STATUS_LABELS).map(([k, v]) => <li key={k} className="flex items-center gap-2"><span className={cn("size-3 rounded", CHIP[k])} />{v}</li>)}
            </ul>
          </Card>
          <Card className="p-4">
            <p className="eyebrow mb-3">Ideias sem data</p>
            {ideas.length ? (
              <ul className="space-y-2 text-sm">
                {ideas.map((p) => <li key={p.id}><Link href={`/marketing/instagram/${p.id}`} className="hover:underline">{p.title}</Link> <span className="text-xs text-zinc-500">· {POST_FORMAT_LABELS[p.format]}</span></li>)}
              </ul>
            ) : <p className="text-sm text-zinc-500">Nenhuma ideia solta.</p>}
          </Card>
        </div>
      </div>
    </>
  );
}
