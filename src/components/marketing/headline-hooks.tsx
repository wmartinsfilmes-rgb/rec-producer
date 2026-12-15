"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Check, Copy, Info, Plus, Sparkles, Star, Trash2 } from "lucide-react";
import {
  avisosHook,
  CATEGORIAS_HOOK,
  categoriaLabel,
  contarPalavras,
  HEADLINE_MAX,
  HOOK_MAX_PALAVRAS,
  MAX_HOOKS,
  textoParaCopiar,
  type HeadlineHooks,
  type Hook,
} from "@/lib/hooks";
import { gerarHeadlineHooks, salvarHeadlineHooks } from "@/app/(app)/marketing/metodo-rec/actions";
import { cn } from "@/lib/utils";
import { Button, Card, Input, Select, Textarea } from "../ui";

type Msg = { tipo: "erro" | "ok"; texto: string };

/** Espaço "Headline + hooks" logo abaixo do roteiro: gerar com a IA grátis, escolher, editar e salvar junto do roteiro. */
export function HeadlineHooksEditor({ roteiroId, inicial, podeGerar, podeSalvar }: { roteiroId: string; inicial: HeadlineHooks; podeGerar: boolean; podeSalvar: boolean }) {
  const router = useRouter();
  const [headline, setHeadline] = useState(inicial.headline);
  const [hooks, setHooks] = useState<Hook[]>(inicial.hooks);
  const [sugHeadlines, setSugHeadlines] = useState<string[]>([]);
  const [sugHooks, setSugHooks] = useState<Hook[]>([]);
  const [novaCat, setNovaCat] = useState(CATEGORIAS_HOOK[0].key);
  const [msg, setMsg] = useState<Msg>();
  const [ocupado, setOcupado] = useState<"gerar" | "salvar">();
  const [alterado, setAlterado] = useState(false);
  const [guia, setGuia] = useState(false);
  const [, startTransition] = useTransition();

  useEffect(() => {
    if (!alterado) return;
    const aviso = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, [alterado]);

  function mudarHooks(f: (h: Hook[]) => Hook[]) {
    setHooks(f);
    setAlterado(true);
  }

  async function gerar() {
    setOcupado("gerar");
    setMsg(undefined);
    const r = await gerarHeadlineHooks(roteiroId);
    setOcupado(undefined);
    if (r.message) return setMsg({ tipo: "erro", texto: r.message });
    setSugHeadlines(r.headlines ?? []);
    setSugHooks(r.hooks ?? []);
    if (r.info) setMsg({ tipo: "ok", texto: r.info });
  }

  async function salvar() {
    setOcupado("salvar");
    setMsg(undefined);
    const r = await salvarHeadlineHooks(roteiroId, { headline, hooks });
    setOcupado(undefined);
    if (r.message) return setMsg({ tipo: "erro", texto: r.message });
    setAlterado(false);
    setMsg({ tipo: "ok", texto: r.info ?? "Salvo." });
    startTransition(() => router.refresh());
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(textoParaCopiar({ headline: headline.trim(), hooks: hooks.filter((h) => h.texto.trim()) }));
      setMsg({ tipo: "ok", texto: hooks.some((h) => h.escolhido) ? "Headline e hooks marcados copiados." : "Headline e hooks copiados." });
    } catch {
      setMsg({ tipo: "erro", texto: "Não consegui copiar. Selecione o texto e copie." });
    }
  }

  function adicionar(h: Hook) {
    if (hooks.length >= MAX_HOOKS) return setMsg({ tipo: "erro", texto: `No máximo ${MAX_HOOKS} hooks por roteiro.` });
    mudarHooks((l) => [...l, { ...h, escolhido: false }]);
  }

  const vazio = !headline.trim() && !hooks.length;
  const temConteudo = !!headline.trim() || hooks.some((h) => h.texto.trim());

  return (
    <Card className="p-5" data-testid="headline-hooks">
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-medium">Headline + hooks</h2>
        {alterado && <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs text-amber-800">Não salvo</span>}
        <div className="ml-auto flex flex-wrap gap-2">
          {podeGerar && <Button variant="secondary" onClick={gerar} disabled={!!ocupado}><Sparkles className="size-4" />{ocupado === "gerar" ? "Escrevendo… (até 1 min)" : "Gerar com IA"}</Button>}
          {temConteudo && <Button variant="secondary" onClick={copiar}><Copy className="size-4" />Copiar</Button>}
          {podeSalvar && <Button onClick={salvar} disabled={!!ocupado || !alterado || !temConteudo}>{ocupado === "salvar" ? "Salvando…" : "Salvar"}</Button>}
        </div>
      </div>
      <p className="mb-4 text-sm text-zinc-500">
        A headline é o texto na tela (e na capa). O hook é a primeira frase falada, nos 3 primeiros segundos: só serve para a pessoa não passar o vídeo.{" "}
        <button type="button" className="inline-flex items-center gap-1 text-brand-600 hover:underline" onClick={() => setGuia((v) => !v)} aria-expanded={guia}><Info className="size-3.5" />{guia ? "Fechar guia" : "Ver os 5 tipos de hook"}</button>
      </p>

      {guia && (
        <div className="mb-5 grid gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-sm sm:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-950" data-testid="guia-hooks">
          {CATEGORIAS_HOOK.map((c) => (
            <div key={c.key}>
              <p className="font-medium">{c.label} <span className="font-normal text-zinc-500">· {c.efeito}</span></p>
              <p className="text-xs text-zinc-500">Para: {c.quando}</p>
              <p className="mt-1 text-xs">{c.regra}</p>
              <p className="mt-1 text-xs italic text-zinc-500">{c.modelos.join(" · ")}</p>
            </div>
          ))}
          <div className="text-xs text-zinc-600 sm:col-span-2 dark:text-zinc-400">
            <p className="font-medium text-zinc-800 dark:text-zinc-200">Como testar</p>
            Grave o mesmo vídeo com 2 ou 3 hooks diferentes, poste com uns 2 dias de intervalo e compare quantas pessoas ficam até o 3º segundo. Não use o mesmo modelo de hook em mais de um vídeo por semana. Fonte: Agência Koko, &quot;30 hooks para reels&quot;.
          </div>
        </div>
      )}

      {msg && <p role={msg.tipo === "erro" ? "alert" : "status"} className={cn("mb-4 rounded-lg border px-3 py-2 text-sm", msg.tipo === "erro" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800")}>{msg.texto}</p>}

      {(sugHeadlines.length > 0 || sugHooks.length > 0) && (
        <div className="mb-5 space-y-3 rounded-xl border border-brand-100 bg-brand-50/60 p-4 dark:border-brand-800 dark:bg-brand-900/30" data-testid="sugestoes">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium">Sugestões da IA</p>
            <button type="button" className="text-xs text-zinc-500 underline" onClick={() => { setSugHeadlines([]); setSugHooks([]); }}>Fechar sugestões</button>
          </div>
          {sugHeadlines.length > 0 && (
            <div>
              <p className="eyebrow mb-1">Headlines</p>
              <ul className="space-y-1.5">
                {sugHeadlines.map((h, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm">
                    <span className="flex-1">{h}</span>
                    <Button variant="secondary" className="h-7 px-2.5 text-xs" onClick={() => { setHeadline(h.slice(0, HEADLINE_MAX * 2)); setAlterado(true); }}>{headline === h ? <><Check className="size-3.5" />Usando</> : "Usar"}</Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {sugHooks.length > 0 && (
            <div>
              <p className="eyebrow mb-1">Hooks</p>
              <ul className="space-y-1.5">
                {sugHooks.map((h, i) => {
                  const ja = hooks.some((x) => x.texto === h.texto);
                  return (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <span className="mt-0.5 shrink-0 rounded-full bg-white px-2 py-0.5 text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">{categoriaLabel(h.categoria)}</span>
                      <span className="flex-1">{h.texto}</span>
                      <Button variant="secondary" className="h-7 px-2.5 text-xs" disabled={ja} onClick={() => adicionar(h)}>{ja ? <><Check className="size-3.5" />Adicionado</> : <><Plus className="size-3.5" />Adicionar</>}</Button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="space-y-5">
        <div>
          <div className="mb-1.5 flex items-baseline justify-between">
            <label htmlFor="headline" className="text-sm font-medium">Headline (texto na tela)</label>
            <span className={cn("font-mono text-xs", headline.length > HEADLINE_MAX ? "font-semibold text-red-600" : "text-zinc-500")}>{headline.length}/{HEADLINE_MAX}</span>
          </div>
          <Input id="headline" value={headline} disabled={!podeSalvar} maxLength={HEADLINE_MAX * 2} placeholder={podeGerar ? "Escreva ou clique em Gerar com IA" : "Escreva a headline"} onChange={(e) => { setHeadline(e.target.value); setAlterado(true); }} />
        </div>

        <div>
          <p className="mb-1.5 text-sm font-medium">Hooks <span className="font-normal text-zinc-500">(marque com a estrela os que vão para o vídeo)</span></p>
          {hooks.length === 0 && <p className="rounded-lg border border-dashed border-zinc-300 px-3 py-4 text-center text-sm text-zinc-500 dark:border-zinc-700">{vazio && podeGerar ? "Nenhum hook ainda. Clique em Gerar com IA ou adicione um abaixo." : "Nenhum hook ainda."}</p>}
          <ul className="space-y-3">
            {hooks.map((h, i) => {
              const avisos = avisosHook(h.texto);
              const n = contarPalavras(h.texto);
              return (
                <li key={i} className={cn("rounded-xl border p-3", h.escolhido ? "border-amber-300 bg-amber-50/50 dark:border-amber-700 dark:bg-amber-900/10" : "border-zinc-200 dark:border-zinc-800")} data-testid="hook">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <button type="button" disabled={!podeSalvar} aria-pressed={h.escolhido} title={h.escolhido ? "Desmarcar" : "Usar no vídeo"}
                      onClick={() => mudarHooks((l) => l.map((x, j) => (j === i ? { ...x, escolhido: !x.escolhido } : x)))}
                      className={cn("inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs", h.escolhido ? "bg-amber-400 text-amber-950" : "border border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700")}>
                      <Star className={cn("size-3.5", h.escolhido && "fill-current")} />{h.escolhido ? "Vai para o vídeo" : "Usar no vídeo"}
                    </button>
                    <Select aria-label="Tipo de hook" className="h-7 w-auto py-0 text-xs" value={h.categoria} disabled={!podeSalvar}
                      onChange={(e) => mudarHooks((l) => l.map((x, j) => (j === i ? { ...x, categoria: e.target.value } : x)))}>
                      {CATEGORIAS_HOOK.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                    </Select>
                    <span className={cn("font-mono text-xs", n > HOOK_MAX_PALAVRAS ? "font-semibold text-red-600" : "text-zinc-500")}>{n} palavras</span>
                    {podeSalvar && <button type="button" className="ml-auto rounded-md p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600" aria-label="Remover hook" onClick={() => mudarHooks((l) => l.filter((_, j) => j !== i))}><Trash2 className="size-4" /></button>}
                  </div>
                  <Textarea aria-label={`Hook ${i + 1}`} className="min-h-14 text-[15px]" value={h.texto} disabled={!podeSalvar} maxLength={400}
                    onChange={(e) => mudarHooks((l) => l.map((x, j) => (j === i ? { ...x, texto: e.target.value } : x)))} />
                  {avisos.length > 0 && h.texto.trim() && (
                    <ul className="mt-1.5 space-y-0.5 text-xs text-amber-700">
                      {avisos.map((a) => <li key={a}>• {a}</li>)}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
          {podeSalvar && hooks.length < MAX_HOOKS && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Select aria-label="Tipo do novo hook" className="h-9 w-auto" value={novaCat} onChange={(e) => setNovaCat(e.target.value)}>
                {CATEGORIAS_HOOK.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
              </Select>
              <Button variant="secondary" onClick={() => mudarHooks((l) => [...l, { categoria: novaCat, texto: "", escolhido: false }])}><Plus className="size-4" />Adicionar hook</Button>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
