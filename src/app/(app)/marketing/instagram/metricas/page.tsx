import Link from "next/link";
import { Clock, ExternalLink, Link2, RefreshCw, Sparkles, UserPlus, Users } from "lucide-react";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/session";
import { formatDateTime, cn } from "@/lib/utils";
import { Alert, Button, Card, PageHeader } from "@/components/ui";
import { PerfilPicker } from "@/components/marketing/perfil-picker";
import { InstagramAbas } from "@/components/marketing/instagram-abas";
import { InsightsPosts } from "@/components/marketing/insights-posts";
import { GraficoAlcance, GraficoSeguidores } from "@/components/marketing/metricas-graficos";
import { contaSelecionada, perfisInstagram } from "@/lib/instagram-perfis";
import { metricasInstagram, type Metricas } from "@/lib/zernio-metricas";
import { ZernioError } from "@/lib/zernio-instagram";
import {
  comParte, DIAS, DIAS_SEMANA, mapaOnline, melhorDia, melhoresHorarios, nomeCidade, nomeFormato, nomeGenero, nomePais,
  ordenarIdade, parseDias, resumoInteracoes, resumoPublico, variacao,
} from "@/lib/instagram-metricas";
import { atualizarMetricas } from "./actions";

const NIVEIS = ["bg-brand-50", "bg-brand-100", "bg-brand-500/60", "bg-brand-700", "bg-brand-900"];
export const metadata = { title: "Métricas do Instagram" };
const nf = new Intl.NumberFormat("pt-BR");
const curto = (n: number) => (n >= 10_000 ? new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 }).format(n) : nf.format(n));

export default async function MetricasInstagramPage({ searchParams }: { searchParams: Promise<{ perfil?: string; dias?: string }> }) {
  await requirePermission("marketing", "ver");
  const sp = await searchParams;
  const dias = parseDias(sp.dias);
  const [perfis, conta] = await Promise.all([perfisInstagram(), contaSelecionada(sp.perfil)]);

  const header = <PageHeader eyebrow="Marketing" title="Instagram" description={conta ? `Métricas de ${conta.label}, lidas no Instagram pelo Zernio.` : "Conecte um Instagram para ver as métricas."} />;
  if (!conta) {
    return (
      <>
        {header}
        <InstagramAbas ativa="metricas" />
        <Card className="p-6">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">Nenhum Instagram conectado ainda. Cadastre a chave do Zernio do cliente em Perfis do Instagram.</p>
          <Link href="/marketing/instagram/perfis" className="mt-4 inline-block"><Button>Perfis do Instagram</Button></Link>
        </Card>
      </>
    );
  }

  const acc = await db.instagramAccount.findUniqueOrThrow({ where: { id: conta.id }, select: { id: true, username: true, name: true, followersCount: true, lastSyncAt: true } });
  let m: Metricas | null = null;
  let falha: string | null = null;
  try {
    m = await metricasInstagram(acc.id, dias);
  } catch (e) {
    falha = e instanceof ZernioError ? e.message : "Não foi possível ler as métricas agora. Tente de novo em alguns minutos.";
  }
  const pq = (d: number) => `/marketing/instagram/metricas?perfil=${acc.id}&dias=${d}`;

  return (
    <>
      {header}
      <InstagramAbas ativa="metricas" perfil={acc.id} />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-gradient-to-tr from-accent-500 via-accent-600 to-brand-600 p-[2px]">
            <span className="grid size-full place-items-center rounded-full bg-white text-xl font-medium text-brand-700 dark:bg-zinc-900">{acc.username.slice(0, 1).toUpperCase()}</span>
          </span>
          <div>
            <h2 className="text-xl font-medium">{conta.clientName ?? acc.name ?? "REC Producer"}</h2>
            <p className="text-sm text-zinc-500">@{acc.username}{acc.followersCount != null && <> · <strong className="font-medium text-zinc-800 dark:text-zinc-200">{nf.format(acc.followersCount)}</strong> seguidores</>}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {perfis.length > 1 && <PerfilPicker options={perfis} value={acc.id} path="/marketing/instagram/metricas" keep={{ dias: String(dias) }} />}
          <div className="inline-flex rounded-xl border border-zinc-200 bg-white p-0.5 text-sm dark:border-zinc-700 dark:bg-zinc-900" data-testid="periodo">
            {DIAS.map((d) => (
              <Link key={d} href={pq(d)} aria-current={d === dias ? "true" : undefined} className={cn("rounded-[10px] px-3 py-1.5", d === dias ? "bg-ink-900 text-white dark:bg-white dark:text-ink-900" : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400")}>
                {d} dias
              </Link>
            ))}
          </div>
          <form action={atualizarMetricas}>
            <input type="hidden" name="accountId" value={acc.id} />
            <Button type="submit" variant="secondary" aria-label="Atualizar métricas" title="Ler de novo no Zernio"><RefreshCw className="size-4" /></Button>
          </form>
          <a href={`https://www.instagram.com/${acc.username}/`} target="_blank" rel="noopener noreferrer" title="Abrir no Instagram"><Button variant="secondary" aria-label="Abrir no Instagram"><ExternalLink className="size-4" /></Button></a>
        </div>
      </div>

      {falha ? <Alert>{falha}</Alert> : m && <Painel m={m} acc={acc} />}
    </>
  );
}

function Variacao({ v }: { v: number | null }) {
  if (v == null) return null;
  return <span className={cn("ml-2 text-xs font-medium", v >= 0 ? "text-emerald-600" : "text-red-600")}>{v >= 0 ? "↗" : "↘"} {Math.abs(v)}%</span>;
}

function Indicador({ titulo, valor, sub, v, icone }: { titulo: string; valor: string; sub?: React.ReactNode; v?: number | null; icone?: React.ReactNode }) {
  return (
    <Card className="p-4" data-testid="indicador">
      <p className="flex items-center gap-1.5 text-sm text-zinc-500">{icone}{titulo}</p>
      <p className="mt-1 text-2xl font-medium tabular-nums">{valor}<Variacao v={v ?? null} /></p>
      {sub && <p className="mt-0.5 text-xs text-zinc-500">{sub}</p>}
    </Card>
  );
}

function Barras({ itens, testId }: { itens: { nome: string; valor: number; parte: number }[]; testId?: string }) {
  const max = Math.max(1, ...itens.map((i) => i.parte));
  return (
    <ul className="space-y-3" data-testid={testId}>
      {itens.map((i) => (
        <li key={i.nome}>
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span className="truncate">{i.nome}</span>
            <span className="shrink-0 tabular-nums"><strong className="font-medium">{nf.format(i.valor)}</strong> <span className="text-xs text-zinc-500">{i.parte}%</span></span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800">
            <div className="h-full rounded-full bg-brand-700" style={{ width: `${Math.max(2, (i.parte / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Bloco({ titulo, sub, children, className, acao }: { titulo: string; sub?: string; children: React.ReactNode; className?: string; acao?: React.ReactNode }) {
  return (
    <Card className={cn("p-5", className)}>
      <div className="mb-4 flex items-start justify-between gap-2">
        <div>
          <h3 className="font-medium">{titulo}</h3>
          {sub && <p className="text-xs text-zinc-500">{sub}</p>}
        </div>
        {acao}
      </div>
      {children}
    </Card>
  );
}

function Dica({ children }: { children: React.ReactNode }) {
  return <p className="mt-4 flex gap-2 rounded-xl bg-zinc-50 px-3 py-2.5 text-xs text-zinc-600 dark:bg-zinc-800/60 dark:text-zinc-300"><Sparkles className="size-3.5 shrink-0 text-accent-600" />{children}</p>;
}

function Painel({ m, acc }: { m: Metricas; acc: { username: string; followersCount: number | null; lastSyncAt: Date | null } }) {
  const t = m.totais ?? {}, a = m.anteriores ?? {};
  const has = (k: string) => typeof t[k] === "number";
  const v = (k: string) => variacao(t[k], a[k]);
  const periodo = `nos últimos ${m.dias} dias`;

  const interacoes = comParte(
    [["Curtidas", "likes"], ["Comentários", "comments"], ["Compartilhamentos", "shares"], ["Salvos", "saves"]]
      .filter(([, k]) => has(k)).map(([nome, k]) => ({ nome, valor: t[k] })),
  );
  const formatos = m.alcancePorFormato ? comParte(m.alcancePorFormato.map((f) => ({ nome: nomeFormato(f.dimension), valor: f.value })).sort((x, y) => y.valor - x.valor)) : [];
  const top = (m.posts ?? []).filter((p) => p.alcance != null).sort((x, y) => (y.alcance ?? 0) - (x.alcance ?? 0)).slice(0, 4);
  const online = m.online ? mapaOnline(m.online) : null;
  const horarios = m.posts ? melhoresHorarios(m.posts) : [];
  const melhor = m.alcancePorDia ? melhorDia(m.alcancePorDia) : null;
  const dem = m.demografia ?? {};
  const lista = (dim: string, nome: (d: string) => string, n = 8) => comParte((dem[dim] ?? []).map((x) => ({ nome: nome(x.dimension), valor: x.value }))).sort((x, y) => y.valor - x.valor).slice(0, n);
  const idade = ordenarIdade(comParte((dem.age ?? []).map((x) => ({ nome: x.dimension, valor: x.value }))));
  const genero = lista("gender", nomeGenero, 3);
  const paises = lista("country", nomePais, 5);
  const cidades = lista("city", nomeCidade, 8);
  const ganhos = m.seguidores?.ganhos, perdidos = m.seguidores?.perdidos;
  const segSerie = m.seguidores?.serie ?? [];
  const resumo = resumoPublico(genero, idade);
  const dicaInter = resumoInteracoes(interacoes);
  const nada = !m.totais && !m.alcancePorDia && !m.seguidores && !m.demografia && !m.posts?.length;

  return (
    <div className="space-y-4" data-testid="metricas">
      {nada && <Alert tone="info">O Zernio ainda não devolveu métricas para este perfil. Contas novas ou com menos de 100 seguidores podem demorar até 48 horas para ter números.</Alert>}

      {(m.totais || ganhos != null) && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {has("reach") && <Indicador titulo="Contas alcançadas" valor={curto(t.reach)} v={v("reach")} sub="pessoas diferentes que viram seu conteúdo" />}
          {has("views") && <Indicador titulo="Visualizações" valor={curto(t.views)} v={v("views")} sub="vezes que o conteúdo apareceu" />}
          {has("accounts_engaged") && <Indicador titulo="Contas engajadas" valor={curto(t.accounts_engaged)} v={v("accounts_engaged")} sub={has("reach") && t.reach > 0 ? `${(Math.round((t.accounts_engaged / t.reach) * 1000) / 10).toLocaleString("pt-BR")}% de quem foi alcançado` : "pessoas que interagiram"} />}
          {has("total_interactions") && <Indicador titulo="Interações" valor={curto(t.total_interactions)} v={v("total_interactions")} sub="curtidas, comentários, salvos e envios" />}
          {has("profile_views") && <Indicador titulo="Visitas ao perfil" valor={curto(t.profile_views)} v={v("profile_views")} sub="vezes que abriram o perfil" />}
          {has("website_clicks") && <Indicador titulo="Cliques no link" valor={curto(t.website_clicks)} v={v("website_clicks")} icone={<Link2 className="size-3.5" />} sub="cliques no link da bio" />}
          {ganhos != null && <Indicador titulo="Novos seguidores" valor={nf.format(ganhos)} icone={<UserPlus className="size-3.5" />} sub={perdidos != null ? `${nf.format(perdidos)} deixaram de seguir · saldo ${ganhos - perdidos >= 0 ? "+" : ""}${nf.format(ganhos - perdidos)}` : undefined} />}
          {acc.followersCount != null && <Indicador titulo="Seguidores hoje" valor={nf.format(acc.followersCount)} icone={<Users className="size-3.5" />} sub={acc.lastSyncAt ? `atualizado em ${formatDateTime(acc.lastSyncAt).slice(0, 10)}` : undefined} />}
        </div>
      )}

      {(m.alcancePorDia?.length || interacoes.length > 0) && (
        <div className="grid gap-4 lg:grid-cols-3">
          {m.alcancePorDia && m.alcancePorDia.length > 0 && (
            <Bloco titulo="Alcance por dia" sub="Contas alcançadas em cada dia (uma mesma pessoa pode contar em dias diferentes)" className={interacoes.length ? "lg:col-span-2" : "lg:col-span-3"}>
              <GraficoAlcance serie={m.alcancePorDia} />
              {melhor && <Dica>Melhor dia: {melhor.texto}, com {nf.format(melhor.valor)} contas alcançadas.</Dica>}
            </Bloco>
          )}
          {interacoes.length > 0 && (
            <Bloco titulo="Interações por tipo" sub={`No período (${m.dias} dias)`}>
              <Barras itens={interacoes} testId="interacoes" />
              {dicaInter && <Dica>{dicaInter}</Dica>}
            </Bloco>
          )}
        </div>
      )}

      {(formatos.length > 0 || segSerie.length > 1 || top.length > 0) && (
        <div className="grid gap-4 lg:grid-cols-3">
          {formatos.length > 0 && <Bloco titulo="Alcance por formato" sub="De onde vieram as contas alcançadas"><Barras itens={formatos} testId="formatos" /></Bloco>}
          {segSerie.length > 1 && <Bloco titulo="Crescimento de seguidores" sub="Seguidores no fim de cada dia"><GraficoSeguidores serie={segSerie} /></Bloco>}
          {top.length > 0 && (
            <Bloco titulo="Posts com maior alcance" sub={periodo.replace(/^n/, "N")} acao={<a href="#insights-posts" className="text-xs font-medium text-brand-700 hover:underline">Ver todos</a>}>
              <ul className="space-y-3" data-testid="top-posts">
                {top.map((p) => (
                  <li key={p.id} className="text-sm">
                    {p.link ? <a href={p.link} target="_blank" rel="noopener noreferrer" className="line-clamp-1 font-medium hover:underline">{p.texto || "(sem legenda)"}</a> : <p className="line-clamp-1 font-medium">{p.texto || "(sem legenda)"}</p>}
                    <p className="text-xs text-zinc-500">{p.formato} · {nf.format(p.alcance ?? 0)} alcançados{p.curtidas != null && ` · ${nf.format(p.curtidas)} curtidas`}</p>
                  </li>
                ))}
              </ul>
            </Bloco>
          )}
        </div>
      )}

      {m.posts && m.posts.length > 0 && (
        <div id="insights-posts" className="scroll-mt-6">
          <Bloco titulo="Insights de cada post" sub={`Posts publicados ${periodo}${m.posts.length >= 50 ? " (os 50 mais recentes)" : ""}. Clique no nome da coluna para ordenar.`}>
            <InsightsPosts posts={m.posts} />
            <p className="mt-3 text-xs text-zinc-500">— = o Instagram não mede isso nesse formato (ex.: visitas ao perfil não existem em Reels; tempo médio só existe em Reels).</p>
          </Bloco>
        </div>
      )}

      {online && (
        <Bloco titulo="Quando postar" sub="Média de seguidores online por dia e hora (horário de Brasília), últimos 30 dias">
          <div className="grid gap-6 lg:grid-cols-[1fr_16rem]">
            <div className="overflow-x-auto">
              <div className="grid min-w-[36rem] gap-[3px] text-[10px]" style={{ gridTemplateColumns: "2.25rem repeat(24, minmax(0, 1fr))" }} data-testid="mapa-online">
                <span />
                {Array.from({ length: 24 }, (_, h) => <span key={h} className="text-zinc-400">{h % 3 === 0 ? `${h}h` : ""}</span>)}
                {online.grade.map((linha, d) => [
                  <span key={`d${d}`} className="self-center text-xs text-zinc-500">{DIAS_SEMANA[d]}</span>,
                  ...linha.map((val, h) => {
                    const nivel = val == null ? -1 : online.max === online.min ? 4 : Math.round(((val - online.min) / (online.max - online.min)) * 4);
                    return <span key={`${d}-${h}`} title={val == null ? "sem dado" : `${DIAS_SEMANA[d]} ${h}h: ${nf.format(val)} seguidores online`} className={cn("h-5 rounded-[3px]", NIVEIS[nivel] ?? "bg-zinc-50 dark:bg-zinc-800")} />;
                  }),
                ])}
              </div>
              <div className="mt-2 flex items-center justify-end gap-1 text-[10px] text-zinc-500">Menos{NIVEIS.map((c) => <span key={c} className={cn("size-3 rounded-[3px]", c)} />)}Mais</div>
            </div>
            <div className="space-y-4 text-sm">
              <div>
                <p className="flex items-center gap-1.5 font-medium"><Clock className="size-4 text-accent-600" />Seguidores mais online</p>
                <p className="mt-1 text-zinc-600 dark:text-zinc-400">Por volta de {online.picos.map((h) => `${h}h`).join(", ").replace(/, ([^,]*)$/, " e $1")}. Pico: {online.pico.dia} às {online.pico.hora}h.</p>
              </div>
              {horarios.length > 0 && (
                <div>
                  <p className="font-medium">Seus posts que mais engajaram saíram</p>
                  <ul className="mt-1 text-zinc-600 dark:text-zinc-400">{horarios.map((h) => <li key={h.texto}>{h.texto} <span className="text-xs text-zinc-500">({h.posts} {h.posts === 1 ? "post" : "posts"})</span></li>)}</ul>
                  <p className="mt-2 text-xs text-zinc-500">Com poucos posts por horário, a indicação fica mais precisa conforme você publica.</p>
                </div>
              )}
            </div>
          </div>
        </Bloco>
      )}

      {(idade.length > 0 || genero.length > 0 || paises.length > 0 || cidades.length > 0) && (
        <Bloco titulo={`Quem segue @${acc.username}`} sub="Perfil dos seguidores neste mês">
          <div className="grid gap-6 md:grid-cols-3">
            {idade.length > 0 && <div><p className="mb-3 text-sm text-zinc-500">Idade</p><Barras itens={idade} testId="idade" /></div>}
            {(genero.length > 0 || paises.length > 0) && (
              <div className="space-y-6">
                {genero.length > 0 && <div><p className="mb-3 text-sm text-zinc-500">Gênero</p><Barras itens={genero} testId="genero" /></div>}
                {paises.length > 0 && <div><p className="mb-3 text-sm text-zinc-500">Países</p><Barras itens={paises} testId="paises" /></div>}
              </div>
            )}
            {cidades.length > 0 && <div><p className="mb-3 text-sm text-zinc-500">Cidades</p><Barras itens={cidades} testId="cidades" /></div>}
          </div>
          {resumo && <Dica>{resumo}</Dica>}
        </Bloco>
      )}

      <p className="text-xs text-zinc-500">
        Números do Instagram lidos pelo Zernio em {formatDateTime(new Date(m.geradoEm))} (o Instagram pode atrasar até 48 horas). A variação compara com os {m.dias} dias anteriores.
        Público e horários online só aparecem em contas com 100 seguidores ou mais. Contas ligadas pelo login do Facebook mostram no máximo 30 dias.
        {m.erros.length > 0 && <span className="block pt-1">Não vieram: {m.erros.join(" · ")}</span>}
      </p>
    </div>
  );
}
