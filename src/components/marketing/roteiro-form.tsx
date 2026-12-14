"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Camera, FileText, NotebookPen, Sparkles, Upload, WandSparkles, X } from "lucide-react";
import { generateRoteiro, inspire } from "@/app/(app)/marketing/metodo-rec/actions";
import { modelarArquivo, modelarTexto, prepararModelo, prepararModeloLink, type Modelo } from "@/app/(app)/marketing/metodo-rec/radar/actions";
import { audioParaWav } from "@/lib/audio-wav";
import { NARRACAO_KEY } from "./modelar-form";
import { DURACAO_MAX, DURACAO_MIN, DURACAO_PASSO, ESTRUTURAS, FUNIS, GATILHOS, formatDuracao, formatWordRange } from "@/lib/roteiro";
import { cn } from "@/lib/utils";
import { Input, Textarea } from "../ui";
import { ActionForm, FormMessage } from "../form-bits";

type NewItem = { kind: "INSTAGRAM"; url: string; note: string } | { kind: "NOTA"; text: string } | { kind: "PDF" };
type Item = NewItem & { id: number };

const funilCard = "flex cursor-pointer gap-3 rounded-xl border border-zinc-200 p-4 has-[:checked]:border-zinc-900 has-[:checked]:bg-zinc-50 dark:border-zinc-800 dark:has-[:checked]:border-zinc-200 dark:has-[:checked]:bg-zinc-800";

function Step({ n, title, badges, children }: { n: number; title: string; badges?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900" aria-labelledby={`passo-${n}`}>
      <div className="mb-4 flex items-center gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-xs font-semibold dark:bg-zinc-800">{n}</span>
        <h2 id={`passo-${n}`} className="text-lg font-medium">{title}</h2>
        {badges}
      </div>
      {children}
    </section>
  );
}

const Pill = ({ tone, children }: { tone: "green" | "zinc"; children: React.ReactNode }) => (
  <span className={cn("rounded-full px-2.5 py-0.5 text-xs", tone === "green" ? "border border-emerald-200 bg-emerald-50 text-emerald-700" : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800")}>{children}</span>
);

function InspireButton({ onClick, pending, disabled, label }: { onClick: () => void; pending: boolean; disabled: boolean; label: string }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled || pending} aria-label={label}
      className="inline-flex h-9 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900">
      <WandSparkles className="size-4" />{pending ? "Pensando…" : "Inspirar"}
    </button>
  );
}

export type AlvoOption = { value: string; label: string; perfilId: string | null; semPerfil: boolean; clientId: string | null };

export function RoteiroForm({ ia, perfis, perfilInicial, referencia, radarId, modeloLink }: { ia: boolean; perfis: AlvoOption[]; perfilInicial?: string; referencia?: string; radarId?: string; modeloLink?: { link: string; perfil?: string; narracao?: boolean } }) {
  const [perfilId, setPerfilId] = useState(perfilInicial ?? "");
  const [state, action, pending] = useActionState(generateRoteiro, undefined);
  const [topic, setTopic] = useState("");
  const [title, setTitle] = useState("");
  const [seconds, setSeconds] = useState(DURACAO_MIN);
  const [funis, setFunis] = useState<string[]>(["TOPO"]);
  const toggleFunil = (k: string) => setFunis((xs) => (xs.includes(k) ? xs.filter((x) => x !== k) : [...xs, k]));
  const [items, setItems] = useState<Item[]>(referencia ? [{ kind: "INSTAGRAM", url: referencia, note: "", id: 0 }] : []);
  const [inspMsg, setInspMsg] = useState<string>();
  const [inspiring, startInspire] = useTransition();
  const [which, setWhich] = useState<"topico" | "titulo">();
  const nextId = useRef(1);
  // "Modelar roteiro" do Radar REC: transcreve o vídeo e já preenche tópico, título e a fala da referência.
  const vaiModelar = !!radarId || !!modeloLink;
  const [modelando, setModelando] = useState(vaiModelar);
  const [modeloMsg, setModeloMsg] = useState<string>();
  const pedido = useRef(false);
  useEffect(() => {
    if (!vaiModelar || pedido.current) return;
    pedido.current = true;
    // Narração colada na aba Modelar: usa o texto dela (não transcreve o vídeo).
    const colada = modeloLink?.narracao ? sessionStorage.getItem(NARRACAO_KEY) ?? "" : "";
    if (modeloLink?.narracao) sessionStorage.removeItem(NARRACAO_KEY);
    const pedidoModelo: Promise<Modelo> = radarId
      ? prepararModelo(radarId)
      : colada.trim()
        ? modelarTexto(colada, modeloLink!.link).then((m) => ({ ...m, url: m.url ?? modeloLink!.link, fala: m.fala ?? colada }))
        : modeloLink!.link
          ? prepararModeloLink(modeloLink!.link, modeloLink!.perfil)
          : Promise.resolve({ message: "A narração não chegou. Volte na aba Modelar e cole de novo." });
    pedidoModelo
      .then((m) => {
        if (m.topic) setTopic(m.topic);
        if (m.title) setTitle(m.title);
        if (m.url !== undefined || m.fala) setItems([{ kind: "INSTAGRAM", url: m.url ?? "", note: m.fala ?? "", id: 0 }]);
        setModeloMsg(m.message ?? m.aviso);
      })
      .catch(() => setModeloMsg("Não consegui analisar o vídeo agora. Preencha os campos ou tente de novo."))
      .finally(() => setModelando(false));
  }, [vaiModelar, radarId, modeloLink]);

  // "Enviar o vídeo": o navegador tira só o áudio (pequeno) e a IA transcreve. Serve para vídeo com música licenciada.
  const [enviando, setEnviando] = useState<number>();
  async function enviarVideo(itemId: number, url: string, file: File) {
    setEnviando(itemId);
    setModeloMsg(undefined);
    try {
      let audio: Awaited<ReturnType<typeof audioParaWav>>;
      try {
        audio = await audioParaWav(file);
      } catch {
        setModeloMsg("Não consegui ler o som desse arquivo. Envie um vídeo MP4 ou MOV (gravação de tela ou vídeo baixado).");
        return;
      }
      const fd = new FormData();
      fd.set("audio", audio.wav, "audio.wav");
      fd.set("url", url);
      if (audio.cortado) fd.set("cortado", "1");
      const m = await modelarArquivo(fd);
      if (m.fala) {
        update(itemId, { note: m.fala });
        if (m.topic) setTopic(m.topic);
        if (m.title) setTitle(m.title);
      }
      setModeloMsg(m.message ?? m.aviso ?? (m.fala ? "Vídeo transcrito: a fala do vídeo de referência, o tópico e o título já estão preenchidos. Confira e clique em Gerar roteiro." : undefined));
    } catch {
      setModeloMsg("Não consegui transcrever o vídeo agora. Tente de novo ou cole a fala.");
    } finally {
      setEnviando(undefined);
    }
  }

  const add = (it: NewItem) => setItems((xs) => [...xs, { ...it, id: nextId.current++ }]);
  const update = (id: number, patch: Partial<Record<string, string>>) => setItems((xs) => xs.map((x) => (x.id === id ? ({ ...x, ...patch } as Item) : x)));
  const remove = (id: number) => setItems((xs) => xs.filter((x) => x.id !== id));
  const pdfCount = items.filter((x) => x.kind === "PDF").length;

  function doInspire(kind: "topico" | "titulo") {
    setWhich(kind);
    setInspMsg(undefined);
    startInspire(async () => {
      const r = await inspire(kind, topic, title, perfilId);
      if (r.text) (kind === "topico" ? setTopic : setTitle)(r.text);
      else setInspMsg(r.message);
    });
  }

  const detalhesJson = JSON.stringify(
    items.flatMap((x): object[] => (x.kind === "INSTAGRAM" ? [{ kind: x.kind, url: x.url, ...(x.note.trim() && { note: x.note }) }] : x.kind === "NOTA" ? [{ kind: x.kind, text: x.text }] : [])),
  );

  return (
    <ActionForm action={action} pending={pending} className="mx-auto max-w-3xl space-y-5">
      <input type="hidden" name="detalhes" value={detalhesJson} />
      {!ia && (
        <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          A IA não está disponível neste endereço. No sistema publicado (app.recproducer.com.br) ela já vem ligada, de graça.
        </p>
      )}
      {modelando && (
        <p role="status" className="flex items-center gap-2 rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-sm text-brand-800">
          <Sparkles className="size-4 animate-pulse" />Analisando o vídeo: transcrevendo a fala e modelando o tema e o gancho. Leva até 1 minuto…
        </p>
      )}
      {!modelando && vaiModelar && !modeloMsg && (
        <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Vídeo modelado: tópico, título e fala do vídeo de referência já estão preenchidos. Escolha o perfil, ajuste se quiser e clique em Gerar roteiro.
        </p>
      )}
      {modeloMsg && <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">{modeloMsg}</p>}
      {inspMsg && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{inspMsg}</p>}

      <Step n={1} title="Perfil do Instagram">
        <label htmlFor="rt-perfil" className="mb-3 block text-sm">Para qual perfil é este roteiro? A IA escreve com o nicho, o público e o tom do perfil.</label>
        {perfis.length ? (
          <select id="rt-perfil" name="perfilId" required value={perfilId} onChange={(e) => setPerfilId(e.target.value)}
            className="h-11 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-900">
            <option value="" disabled>Escolha o perfil do Instagram</option>
            {perfis.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        ) : (
          <p className="text-sm text-zinc-500">Nenhum perfil do Instagram cadastrado. <Link href="/marketing/instagram/perfis" className="text-brand-600 hover:underline">Cadastrar perfil do Instagram</Link></p>
        )}
        {perfis.find((p) => p.value === perfilId)?.semPerfil && (
          <p className="mt-2 text-sm text-zinc-500">Este perfil ainda não tem nicho, público e tom no Método REC, então a IA escreve só com o nome e o @. <Link href="/marketing/metodo-rec/perfis/novo" className="text-brand-600 hover:underline">Completar o perfil</Link></p>
        )}
        {state?.errors?.perfilId && <p className="mt-1 text-xs text-red-600">{state.errors.perfilId}</p>}
      </Step>

      <Step n={2} title="Tópico">
        <div className="mb-3 flex items-center justify-between gap-3">
          <label htmlFor="rt-topic" className="text-sm">Sobre o que é este vídeo?</label>
          <InspireButton label="Inspirar tópico" onClick={() => doInspire("topico")} pending={inspiring && which === "topico"} disabled={!ia || inspiring} />
        </div>
        <Textarea id="rt-topic" name="topic" rows={4} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Descreva o tema do seu vídeo aqui..." maxLength={3000} />
        {state?.errors?.topic && <p className="mt-1 text-xs text-red-600">{state.errors.topic}</p>}
      </Step>

      <Step n={3} title="Título">
        <div className="mb-3 flex items-center justify-between gap-3">
          <label htmlFor="rt-title" className="text-sm">Qual é o título deste vídeo?</label>
          <InspireButton label="Inspirar título" onClick={() => doInspire("titulo")} pending={inspiring && which === "titulo"} disabled={!ia || inspiring || !topic.trim()} />
        </div>
        <Input id="rt-title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} className="h-11" />
        {state?.errors?.title && <p className="mt-1 text-xs text-red-600">{state.errors.title}</p>}
      </Step>

      <Step n={4} title="Etapa do funil">
        <p className="mb-3 text-sm">Para quem é este vídeo? Escolha uma ou mais etapas. O roteiro muda o objetivo e a chamada final conforme a escolha.</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {FUNIS.map((f) => (
            <label key={f.key} className={funilCard}>
              <input type="checkbox" name="funil" value={f.key} checked={funis.includes(f.key)} onChange={() => toggleFunil(f.key)} className="mt-1 size-4 accent-zinc-900" />
              <span>
                <span className="block font-medium">{f.label}</span>
                <span className="block text-sm text-zinc-500">{f.description}</span>
              </span>
            </label>
          ))}
          <label className={funilCard}>
            <input type="checkbox" checked={funis.length === FUNIS.length} onChange={(e) => setFunis(e.target.checked ? FUNIS.map((f) => f.key) : [])} className="mt-1 size-4 accent-zinc-900" />
            <span>
              <span className="block font-medium">Todos</span>
              <span className="block text-sm text-zinc-500">Um vídeo que passa pelas três etapas.</span>
            </span>
          </label>
        </div>
        {(state?.errors?.funis || funis.length === 0) && <p className="mt-2 text-xs text-red-600">{state?.errors?.funis ?? "Escolha pelo menos uma etapa do funil."}</p>}
      </Step>

      <Step n={5} title="Detalhes" badges={<Pill tone="zinc">Opcional</Pill>}>
        <p className="mb-3 text-sm">Adicione informações específicas do tema com links do Instagram, PDFs ou notas de texto.</p>
        <div className="flex flex-wrap gap-2">
          {[
            { label: "+ Instagram", icon: Camera, onClick: () => add({ kind: "INSTAGRAM", url: "", note: "" }), disabled: items.length >= 10 },
            { label: "+ PDF", icon: FileText, onClick: () => add({ kind: "PDF" }), disabled: pdfCount >= 3 || items.length >= 10 },
            { label: "+ Nota de texto", icon: NotebookPen, onClick: () => add({ kind: "NOTA", text: "" }), disabled: items.length >= 10 },
          ].map((b) => (
            <button key={b.label} type="button" onClick={b.onClick} disabled={b.disabled}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-zinc-200 px-4 text-sm hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700">
              <b.icon className="size-4" />{b.label}
            </button>
          ))}
        </div>
        {items.length > 0 && (
          <ul className="mt-3 space-y-2">
            {items.map((x) => (
              <li key={x.id} className="flex items-start gap-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                <span className="mt-1 rounded bg-zinc-100 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase text-zinc-500 dark:bg-zinc-800">{x.kind === "NOTA" ? "Nota" : x.kind}</span>
                <div className="min-w-0 flex-1 space-y-2">
                  {x.kind === "INSTAGRAM" && (
                    <>
                      <Input aria-label="Link do Instagram" type="url" value={x.url} onChange={(e) => update(x.id, { url: e.target.value })} placeholder="https://www.instagram.com/reel/..." />
                      <Textarea aria-label="Fala do vídeo de referência" rows={4} value={x.note} onChange={(e) => update(x.id, { note: e.target.value })} placeholder="Cole aqui a fala do vídeo, ou clique em Enviar o vídeo para a IA transcrever." maxLength={8000} />
                      <label className={cn("inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 px-3 text-sm hover:bg-zinc-50 dark:border-zinc-700", (!ia || enviando !== undefined) && "pointer-events-none opacity-50")}>
                        <Upload className="size-4" />{enviando === x.id ? "Transcrevendo o vídeo…" : "Enviar o vídeo"}
                        <input type="file" accept="video/*,audio/*" className="sr-only" aria-label="Enviar o vídeo para transcrever" disabled={!ia || enviando !== undefined}
                          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void enviarVideo(x.id, x.url, f); }} />
                      </label>
                      <p className="text-xs text-zinc-500">Gravação da tela do celular com som, ou o vídeo baixado. A IA ouve e escreve a fala aqui.</p>
                    </>
                  )}
                  {x.kind === "NOTA" && <Textarea aria-label="Nota de texto" rows={3} value={x.text} onChange={(e) => update(x.id, { text: e.target.value })} maxLength={5000} />}
                  {x.kind === "PDF" && <input aria-label="Arquivo PDF" type="file" name="pdf" accept="application/pdf,.pdf" required className="block w-full text-sm" />}
                </div>
                <button type="button" onClick={() => remove(x.id)} aria-label="Remover detalhe" className="mt-1 text-zinc-400 hover:text-zinc-700"><X className="size-4" /></button>
              </li>
            ))}
          </ul>
        )}
      </Step>

      <Step n={6} title="Estruturas" badges={<><Pill tone="green">Novo</Pill><Pill tone="zinc">Opcional</Pill></>}>
        <p className="mb-3 text-sm">Escolha as estruturas de roteiro que serão aplicadas na geração. A estrutura de retenção recomendada já vem ativada.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {ESTRUTURAS.map((e) => (
            <label key={e.key} className="flex cursor-pointer gap-3 rounded-xl border border-zinc-200 p-4 has-[:checked]:border-zinc-900 dark:border-zinc-800 dark:has-[:checked]:border-zinc-200">
              <input type="checkbox" name="estruturas" value={e.key} defaultChecked={e.padrao} className="mt-1 size-4 accent-zinc-900" />
              <span>
                <span className="block font-medium">{e.label}</span>
                <span className="block text-sm text-zinc-500">{e.description}</span>
              </span>
            </label>
          ))}
        </div>
      </Step>

      <Step n={7} title="Gatilhos" badges={<><Pill tone="green">Novo</Pill><Pill tone="zinc">Opcional</Pill></>}>
        <p className="mb-3 text-sm">Escolha os gatilhos do gancho. A IA usa só os escolhidos. Sem nenhum marcado, ela escolhe o que mais combina com o tema.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {GATILHOS.map((g) => (
            <label key={g.key} className="flex cursor-pointer gap-3 rounded-xl border border-zinc-200 p-4 has-[:checked]:border-zinc-900 dark:border-zinc-800 dark:has-[:checked]:border-zinc-200">
              <input type="checkbox" name="gatilhos" value={g.key} className="mt-1 size-4 accent-zinc-900" />
              <span>
                <span className="block font-medium">{g.label}</span>
                <span className="block text-sm text-zinc-500">{g.description}</span>
              </span>
            </label>
          ))}
        </div>
      </Step>

      <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-3 flex items-center justify-between gap-3">
          <label htmlFor="rt-min" className="text-lg font-medium">Duração do vídeo</label>
          <span className="text-sm text-zinc-500" data-testid="faixa-palavras">{formatWordRange(seconds)}</span>
        </div>
        <div className="flex justify-between text-xs text-zinc-500"><span>{formatDuracao(DURACAO_MIN)}</span><span>{formatDuracao(DURACAO_MAX)}</span></div>
        <input id="rt-min" name="seconds" type="range" min={DURACAO_MIN} max={DURACAO_MAX} step={DURACAO_PASSO} value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} className="w-full accent-zinc-900" />
      </section>

      <FormMessage state={state} />
      <div className="flex justify-center">
        <button type="submit" disabled={!ia || pending || modelando || enviando !== undefined || funis.length === 0}
          className="inline-flex items-center gap-3 rounded-full bg-zinc-950 py-2 pl-2 pr-6 font-semibold text-white shadow-lg hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50">
          <span className="grid size-9 place-items-center rounded-full bg-white text-zinc-950"><Sparkles className="size-4" /></span>
          {pending ? "Gerando roteiro… (pode levar 1 minuto)" : "Gerar roteiro"}
        </button>
      </div>
      {ia && <p className="text-center text-xs text-zinc-500">IA grátis: dá para gerar dezenas de roteiros por dia. Se a cota do dia acabar, ela volta às 21h.</p>}
    </ActionForm>
  );
}
