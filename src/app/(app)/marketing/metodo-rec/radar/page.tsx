import Link from "next/link";
import { AtSign, ExternalLink, Hash, Radar, Sparkles, UserRound } from "lucide-react";
import { db } from "@/lib/db";
import { can, requirePermission } from "@/lib/session";
import { formatDateTime } from "@/lib/utils";
import { Card, PageHeader, Select, Button } from "@/components/ui";
import { ActionButton } from "@/components/action-buttons";
import { ProfileForm, ReferenceForm, SourceForm } from "@/components/marketing/radar-forms";
import { analyzeItem, refreshRadar, removeItem, removeSource } from "./actions";
import { RADAR_INTERVALO_MIN, RADAR_PERFIL_INTERVALO_MIN } from "@/lib/radar-busca";
import { MetodoTabs } from "../tabs";

export const metadata = { title: "Radar REC · Método REC" };
const nf = new Intl.NumberFormat("pt-BR");
// O radar mostra só Reels e Carrossel; fotos únicas achadas antes ficam guardadas, mas escondidas. Referências salvas pela equipe aparecem sempre.
// Tirar um tema ou perfil esconde o que o radar achou por ele (fica guardado, não é apagado).
const SEM_FOTO_DO_RADAR = {
  AND: [{ NOT: { origin: "INSTAGRAM", mediaType: "POST" } }, { OR: [{ origin: "MANUAL" }, { source: { is: { deletedAt: null } } }] }],
};

export default async function RadarPage({ searchParams }: { searchParams: Promise<{ fonte?: string; ordem?: string }> }) {
  const me = await requirePermission("marketing", "ver");
  const sp = await searchParams;
  const fontes = await db.radarSource.findMany({ where: { deletedAt: null }, orderBy: { value: "asc" }, include: { _count: { select: { items: { where: { deletedAt: null, ...SEM_FOTO_DO_RADAR } } } } } });
  const sources = fontes.filter((s) => s.kind === "HASHTAG");
  const perfis = fontes.filter((s) => s.kind === "PERFIL");
  const escolhida = fontes.find((s) => s.id === sp.fonte);
  // Perfil escolhido: mostra todas as publicações daquele @ (inclusive as que vieram por hashtag), das mais engajadas para as menos.
  const ordem = sp.ordem ?? (escolhida?.kind === "PERFIL" ? "engajamento" : "");
  const filtro = escolhida ? (escolhida.kind === "PERFIL" ? { author: escolhida.value } : { sourceId: escolhida.id }) : {};
  const [items, porAutor] = await Promise.all([
    db.radarItem.findMany({
      where: { deletedAt: null, ...SEM_FOTO_DO_RADAR, ...filtro },
      orderBy: ordem === "engajamento" ? [{ score: { sort: "desc", nulls: "last" } }, { likes: { sort: "desc", nulls: "last" } }, { comments: { sort: "desc", nulls: "last" } }] : [{ postedAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
      include: { source: { select: { value: true, kind: true } } },
      take: 100,
    }),
    perfis.length
      ? db.radarItem.groupBy({ by: ["author"], where: { deletedAt: null, ...SEM_FOTO_DO_RADAR, author: { in: perfis.map((p) => p.value) } }, _count: { _all: true } })
      : Promise.resolve([]),
  ]);
  const qtdDoPerfil = new Map(porAutor.map((g) => [g.author, g._count._all]));
  const canCreate = can(me, "marketing", "criar");
  const canDelete = can(me, "marketing", "excluir");

  return (
    <>
      <PageHeader eyebrow="Marketing" title="Método REC" description="O que está viralizando no Instagram nos temas da REC, para ficar antenado." />
      <MetodoTabs active="radar" />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="mb-3 flex items-center gap-2 font-medium"><Radar className="size-4 text-accent-500" />Temas do nicho</h2>
            {sources.length ? (
              <FonteLista fontes={sources.map((s) => ({ ...s, qtd: s._count.items }))} sinal="#" canDelete={canDelete} />
            ) : <p className="mb-4 text-sm text-zinc-500">Adicione os temas da REC em forma de hashtag, como #videomaker ou #filmagemdecasamento. O radar olha o Instagram inteiro nesses temas.</p>}
            {canCreate && <SourceForm />}
            {fontes.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-4 dark:border-zinc-800">
                <ActionButton action={refreshRadar} fields={{}} label="Atualizar agora" pendingText="Olhando o Instagram…" />
              </div>
            )}
          </Card>
          <Card className="p-5">
            <h2 className="mb-3 flex items-center gap-2 font-medium"><UserRound className="size-4 text-accent-500" />Perfis para modelar</h2>
            {perfis.length ? (
              <FonteLista fontes={perfis.map((s) => ({ ...s, qtd: qtdDoPerfil.get(s.value) ?? 0 }))} sinal="@" canDelete={canDelete} />
            ) : <p className="mb-4 text-sm text-zinc-500">Coloque o @ de um perfil do Instagram e o radar mostra os Reels e Carrosséis mais engajados dele, para modelar roteiros.</p>}
            {canCreate && <ProfileForm />}
          </Card>
          <Card className="p-5 text-sm">
            <h2 className="mb-2 flex items-center gap-2 font-medium"><Sparkles className="size-4 text-brand-600" />Como o radar funciona</h2>
            <p className="text-zinc-600 dark:text-zinc-400">A cada {RADAR_INTERVALO_MIN} minutos o sistema olha no Instagram cada tema acima e guarda os Reels e Carrosséis públicos que usam a hashtag, de qualquer perfil (fotos únicas ficam de fora). O que o Instagram libera: as mais populares e as publicadas nas últimas 24 horas. Como o radar olha o tempo todo e vai acumulando, pega praticamente tudo.</p>
            <p className="mt-2 text-zinc-600 dark:text-zinc-400">Perfis: a cada {RADAR_PERFIL_INTERVALO_MIN} minutos o radar pega as publicações mais recentes de cada @ (até 50, o quanto a Meta liberar) e mostra os Reels e Carrosséis em ordem de engajamento. &quot;3× a média do perfil&quot; quer dizer que o post teve 3 vezes mais curtidas e comentários que a média do perfil. &quot;Modelar roteiro&quot; transcreve a fala do vídeo com a IA grátis e abre um roteiro novo já preenchido com o mesmo tema e o mesmo gancho, para dizer de outro jeito. Só funciona com perfis públicos comerciais ou de criador.</p>
            <p className="mt-2 text-zinc-600 dark:text-zinc-400">&quot;Analisar com IA&quot; usa a IA grátis do sistema: com base nos ganchos e templates do Método REC, diz qual gatilho o post usou, por que funcionou, sugere um gancho e ideias de roteiro para os clientes. A IA lê a legenda e os números, não o vídeo. A cota grátis renova todo dia às 21h.</p>
            <p className="mt-2 text-zinc-600 dark:text-zinc-400">Regras do Instagram: ele não informa o @ de quem postou (abra o link para ver), cada Instagram conectado pode vigiar até 30 hashtags diferentes por semana, e precisa estar ligado no Zernio pelo login do Facebook (Marketing &gt; Instagram &gt; Perfis).</p>
          </Card>
        </div>

        <div className="space-y-6">
          {canCreate && (
            <Card className="p-5">
              <h2 className="mb-3 font-medium">Salvar uma referência</h2>
              <ReferenceForm themes={sources.map((s) => ({ id: s.id, value: s.value }))} />
            </Card>
          )}
          <Card>
            <form className="flex flex-wrap items-center gap-2 border-b border-zinc-200 p-3 dark:border-zinc-800">
              <Select name="fonte" defaultValue={sp.fonte ?? ""} aria-label="Filtrar por tema ou perfil" className="max-w-56">
                <option value="">Todos os temas e perfis</option>
                {sources.length > 0 && <optgroup label="Temas">{sources.map((s) => <option key={s.id} value={s.id}>#{s.value}</option>)}</optgroup>}
                {perfis.length > 0 && <optgroup label="Perfis">{perfis.map((s) => <option key={s.id} value={s.id}>@{s.value}</option>)}</optgroup>}
              </Select>
              <Select name="ordem" defaultValue={ordem} aria-label="Ordem" className="max-w-48">
                <option value="">Mais recentes</option>
                <option value="engajamento">Maior engajamento</option>
              </Select>
              <Button type="submit" variant="secondary">Filtrar</Button>
            </form>
            {items.length ? (
              <ul className="divide-y divide-zinc-100 dark:divide-zinc-800" data-testid="referencias">
                {items.map((it) => (
                  <li key={it.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                        {it.author ? `@${it.author}` : it.origin === "INSTAGRAM" ? "Publicação no Instagram" : "Perfil não informado"}
                        <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-zinc-500 dark:bg-zinc-800">{it.mediaType === "REELS" ? "Reels" : it.mediaType === "CARROSSEL" ? "Carrossel" : "Post"}</span>
                        {it.score != null && (it.score >= 2 || (it.score >= 1 && it.source?.kind === "PERFIL")) && <span className="rounded-full bg-accent-50 px-2 py-0.5 text-xs text-accent-700">{it.score}× a média do perfil</span>}
                        {it.inTop && <span className="rounded-full bg-accent-50 px-2 py-0.5 text-xs text-accent-700">Entre as mais populares</span>}
                        {it.origin === "MANUAL" && <span className="text-xs font-normal text-zinc-500">salva pela equipe · {formatDateTime(it.createdAt)}</span>}
                        {it.origin === "INSTAGRAM" && <span className="text-xs font-normal text-zinc-500">achada pelo radar{it.source ? (it.source.kind === "PERFIL" ? " no perfil" : ` em #${it.source.value}`) : ""}{it.postedAt ? ` · postada ${formatDateTime(it.postedAt)}` : ""}</span>}
                      </p>
                      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                        {[it.views != null && `${nf.format(it.views)} visualizações`, it.likes != null && `${nf.format(it.likes)} curtidas`, it.comments != null && `${nf.format(it.comments)} comentários`].filter(Boolean).join(" · ") || "Sem números informados"}
                      </p>
                      {it.caption && <p className="mt-1 line-clamp-3 whitespace-pre-line text-sm text-zinc-700 dark:text-zinc-300">{it.caption}</p>}
                      {it.notes && <p className="mt-1 text-sm">{it.notes}</p>}
                      {it.analysis && (
                        <details className="mt-2 rounded-lg border border-brand-100 bg-brand-50/50 p-3 text-sm dark:border-zinc-800 dark:bg-zinc-900" open>
                          <summary className="cursor-pointer font-medium text-brand-800 dark:text-zinc-200">Análise da IA{it.analyzedAt ? ` · ${formatDateTime(it.analyzedAt)}` : ""}</summary>
                          <p className="mt-2 whitespace-pre-line text-zinc-700 dark:text-zinc-300">{it.analysis}</p>
                        </details>
                      )}
                      <a href={it.permalink} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-sm text-brand-700 hover:underline">Ver no Instagram <ExternalLink className="size-3.5" /></a>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2 sm:max-w-64 sm:justify-end">
                      {canCreate && <ActionButton action={analyzeItem} fields={{ id: it.id }} label={it.analysis ? "Analisar de novo" : "Analisar com IA"} pendingText="Analisando…" />}
                      {canCreate && it.mediaType !== "POST" && (
                        <Link href={`/marketing/metodo-rec/roteiros/novo?radar=${it.id}`} className="inline-flex h-9 items-center rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100">Modelar roteiro</Link>
                      )}
                      {canDelete && <ActionButton action={removeItem} fields={{ id: it.id }} label="Remover" variant="danger" confirmMessage="Remover esta referência do radar?" />}
                    </div>
                  </li>
                ))}
              </ul>
            ) : <p className="p-8 text-center text-sm text-zinc-500">Nada no radar ainda. As publicações aparecem aqui quando o Instagram devolver posts dos seus temas e perfis, ou quando você salvar uma acima.</p>}
          </Card>
        </div>
      </div>
    </>
  );
}

type Fonte = { id: string; value: string; notes: string | null; checkError: string | null; checkedAt: Date | null; qtd: number };

function FonteLista({ fontes, sinal, canDelete }: { fontes: Fonte[]; sinal: "#" | "@"; canDelete: boolean }) {
  const Icone = sinal === "#" ? Hash : AtSign;
  return (
    <ul className="mb-4 space-y-1.5 text-sm" data-testid={sinal === "#" ? "fontes" : "perfis"}>
      {fontes.map((s) => (
        <li key={s.id}>
          <div className="flex items-center justify-between gap-2">
            <Link href={`/marketing/metodo-rec/radar?fonte=${s.id}`} className="flex min-w-0 items-center gap-1.5 hover:underline" title={s.notes ?? undefined}>
              <Icone className="size-3.5 shrink-0 text-zinc-400" />
              <span className="truncate">{s.value}</span>
              <span className="text-xs text-zinc-500">({s.qtd})</span>
            </Link>
            {canDelete && <ActionButton action={removeSource} fields={{ id: s.id }} label="Tirar" confirmMessage={`Tirar ${sinal}${s.value} do radar? O que o radar achou por ele sai da lista (fica guardado, não é apagado).`} />}
          </div>
          {s.checkError ? (
            <p className="mt-0.5 pl-5 text-xs text-red-600">{s.checkError}</p>
          ) : (
            <p className="mt-0.5 pl-5 text-xs text-zinc-500">{s.checkedAt ? `Olhado no Instagram ${formatDateTime(s.checkedAt)}` : "Ainda não olhado no Instagram"}</p>
          )}
        </li>
      ))}
    </ul>
  );
}
