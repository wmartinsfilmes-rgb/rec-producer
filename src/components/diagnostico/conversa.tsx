"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Activity, ArrowUp, Check, Heart, Loader2, MessageCircle, Play, Undo2 } from "lucide-react";
import {
  conferir, DORES, DORES_MAX, mostrarWhatsapp, NICHOS, numero, PASSOS, PILAR_KEYS, PILARES, primeiroNome, RENDAS, rotulo, SEGUIDORES,
  type AnalisePublica, type ChavePasso, type Opcao, type Perfil, type Reel, type Respostas,
} from "@/lib/diagnostico";
import { cn } from "@/lib/utils";

const DIGITANDO_MS = 700;
const FOCO = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600";
const PRINCIPAL = cn("inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 text-[15px] font-medium text-white transition-colors hover:bg-emerald-800 disabled:bg-zinc-200 disabled:text-zinc-500", FOCO);

type Campo = { label: string; placeholder: string; type: "text" | "tel" | "email"; autoComplete: string };
const CAMPOS: Partial<Record<ChavePasso, Campo>> = {
  nome: { label: "Seu nome", placeholder: "Digite seu nome", type: "text", autoComplete: "name" },
  whatsapp: { label: "WhatsApp com DDD", placeholder: "(11) 90000-0000", type: "tel", autoComplete: "tel-national" },
  email: { label: "Seu e-mail", placeholder: "voce@email.com", type: "email", autoComplete: "email" },
  instagram: { label: "@ do Instagram", placeholder: "@seuperfil", type: "text", autoComplete: "off" },
};

/** Envia para a página pública; null quando a rede ou o servidor falha. */
async function postar<T>(url: string, corpo: unknown, ms: number): Promise<{ ok: boolean; dados: (T & { message?: string }) | null }> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(ms) });
    return { ok: res.ok, dados: await res.json().catch(() => null) };
  } catch {
    return { ok: false, dados: null };
  }
}

/** Conversa do diagnóstico: uma pergunta por vez, com leitura do perfil no meio e o fechamento no fim. */
export function Conversa() {
  const [r, setR] = useState<Respostas>({});
  const [atual, setAtual] = useState(0);
  const [falas, setFalas] = useState(0);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [analise, setAnalise] = useState<AnalisePublica | null>(null);
  const [fase, setFase] = useState<"pergunta" | "lendo" | "confirmar" | "analisando" | "notas" | "enviando" | "falhou" | "fim">("pergunta");
  const [texto, setTexto] = useState("");
  const [dores, setDores] = useState<string[]>([]);
  const [site, setSite] = useState("");
  const [erro, setErro] = useState("");
  const fim = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const ref = useRef("");
  const fila = useRef<Promise<unknown>>(Promise.resolve());

  const passo = PASSOS[atual] as ChavePasso | undefined;
  const nome = primeiroNome(r.nome ?? "");
  const reels = perfil?.reels ?? [];

  function perguntas(k: ChavePasso): string[] {
    switch (k) {
      case "nome": return ["Oi! Em 2 minutos eu leio o seu perfil no Instagram e mostro o que mais trava o crescimento dele.", "Para começar: qual é o seu nome?"];
      case "whatsapp": return [`Prazer, ${nome}! Qual é o seu WhatsApp? É por lá que falamos com você sobre o resultado.`];
      case "email": return ["E o seu melhor e-mail?"];
      case "instagram": return ["Agora o principal: qual é o @ do perfil? Vou abrir ele aqui."];
      case "reel": return perfil
        ? [reels.length ? "Estes são os seus últimos reels. Escolha um para eu analisar." : "Não achei reels recentes nesse perfil. Vou usar os dados do perfil."]
        : ["Não consegui abrir esse perfil. Isso acontece com perfis pessoais ou privados. Vamos seguir assim mesmo.", "Quantos seguidores ele tem?"];
      case "nicho": return ["Em qual área o perfil atua?"];
      case "dores": return [`Na hora de produzir conteúdo, o que mais pesa para você? Escolha até ${DORES_MAX}.`];
      case "renda": return ["Última pergunta: quanto o seu negócio fatura por mês, mais ou menos?"];
    }
  }
  const textos = passo ? perguntas(passo) : [];
  const total = textos.length;
  const pronto = fase === "pergunta" && !!passo && falas >= total;

  useEffect(() => {
    if (fase !== "pergunta" || !passo || falas >= total) return;
    const t = setTimeout(() => setFalas((n) => n + 1), DIGITANDO_MS);
    return () => clearTimeout(t);
  }, [fase, passo, falas, total]);

  useEffect(() => {
    if (atual === 0) return; // na abertura a página fica no topo
    if (pronto) campo.current?.focus({ preventScroll: true });
    const alvo = fase === "notas" ? document.getElementById("notas") : fim.current;
    alvo?.scrollIntoView({ block: fase === "notas" ? "start" : "end", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [atual, falas, pronto, fase, erro]);

  /** Grava o que já foi respondido, um pedido de cada vez, para um atrasado não passar por cima do novo. */
  function gravar(dados: Respostas) {
    ref.current ||= crypto.randomUUID();
    const pedido = fila.current.then(() => postar("/api/diagnostico", { ref: ref.current, respostas: dados, site, origem: Object.fromEntries(new URLSearchParams(location.search)) }, 20_000));
    fila.current = pedido;
    return pedido;
  }

  function avancar(dados: Respostas, para = atual + 1) {
    setR(dados);
    setErro("");
    setTexto("");
    setFalas(0);
    setFase("pergunta");
    setAtual(para);
  }

  async function lerPerfil(username: string) {
    setFase("lendo");
    await gravar({ ...r, instagram: username });
    const { dados } = await postar<{ perfil: Perfil | null }>("/api/diagnostico/perfil", { ref: ref.current, username }, 45_000);
    const p = dados?.perfil ?? null;
    setPerfil(p);
    if (p) setFase("confirmar");
    else avancar({ ...r, instagram: username, reel: undefined, seguidores: undefined });
  }

  async function analisar(dados: Respostas) {
    setR(dados);
    setAtual(atual + 1);
    setFase("analisando");
    await gravar(dados);
    const res = await postar<{ analise: AnalisePublica | null }>("/api/diagnostico/analise", { ref: ref.current }, 90_000);
    const a = res.dados?.analise ?? null;
    setAnalise(a);
    avancar(dados, atual + 1);
    if (a) setFase("notas"); // a pessoa lê o resultado antes da próxima pergunta
  }

  async function concluir(dados: Respostas) {
    setR(dados);
    setErro("");
    setAtual(PASSOS.length);
    setFase("enviando");
    const { ok, dados: d } = await gravar(dados);
    if (ok) return setFase("fim");
    setErro(d?.message ?? "Não consegui enviar. Confira a internet e tente de novo.");
    setFase("falhou");
  }

  function responder<K extends keyof Respostas>(k: K, valor: unknown) {
    const c = conferir(k, valor);
    if ("erro" in c) return setErro(c.erro);
    const dados: Respostas = { ...r, [k]: c.valor };
    setErro("");
    if (k === "instagram") { setR(dados); void lerPerfil(c.valor as string); return; }
    if (k === "nicho" && perfil) return void analisar(dados);
    if (k === "renda") return void concluir(dados);
    if (k !== "nome") void gravar(dados);
    avancar(dados);
  }

  function pularReel() {
    const dados = { ...r, reel: undefined };
    avancar(dados);
  }

  function voltar() {
    // Do nicho para trás de um perfil já lido, volta para a escolha do reel; nas outras, para a pergunta anterior.
    const k = PASSOS[atual - 1];
    setTexto(k === "whatsapp" ? mostrarWhatsapp(r.whatsapp!) : k === "nome" ? r.nome! : k === "email" ? r.email! : k === "instagram" ? `@${r.instagram}` : "");
    setErro("");
    setFase("pergunta");
    setFalas(9);
    setAtual(atual - 1);
  }
  // Depois das notas não dá para voltar: elas já foram feitas com as respostas de antes.
  const podeVoltar = atual > 0 && ((pronto && !(passo === "dores" && analise)) || fase === "falhou");

  function resposta(k: ChavePasso) {
    if (k === "nome") return r.nome;
    if (k === "whatsapp") return mostrarWhatsapp(r.whatsapp ?? "");
    if (k === "email") return r.email;
    if (k === "instagram") return `@${r.instagram}`;
    if (k === "reel") {
      if (!perfil) return rotulo(SEGUIDORES, r.seguidores);
      const reel = reels.find((x) => x.id === r.reel);
      return reel ? `Reel: ${reel.legenda ? cortar(reel.legenda, 60) : "sem legenda"}` : "Seguir sem escolher um reel";
    }
    if (k === "nicho") return rotulo(NICHOS, r.nicho);
    if (k === "dores") return (r.dores ?? []).map((d) => rotulo(DORES, d)).join(" e ");
    return rotulo(RENDAS, r.renda);
  }

  const campoAtual = passo && CAMPOS[passo];
  return (
    <div className="flex min-h-dvh flex-col bg-zinc-50 text-zinc-900 [color-scheme:light]">
      <header className="sticky top-0 z-10 border-b border-zinc-200 bg-white">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <Activity aria-hidden className="size-5 shrink-0 text-emerald-700" />
            <h1 className="truncate font-medium">Diagnóstico de perfil</h1>
          </div>
          <span className="shrink-0 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800" data-testid="progresso">{atual} de {PASSOS.length}</span>
        </div>
        <div className="h-0.5 bg-emerald-700 transition-[width] duration-500" style={{ width: `${(atual / PASSOS.length) * 100}%` }} />
      </header>

      <main className="mx-auto w-full max-w-xl flex-1 px-4 py-6">
        <div aria-live="polite" className="space-y-4">
          {PASSOS.slice(0, atual).map((k) => (
            <div key={k} className="space-y-4">
              <Bot textos={perguntas(k)} />
              <Minha>{resposta(k)}</Minha>
              {k === "instagram" && perfil && <Bot><CartaoPerfil p={perfil} /></Bot>}
              {k === "nicho" && analise && <Bot><Notas a={analise} reel={!!r.reel} /></Bot>}
            </div>
          ))}
          {passo && (fase === "pergunta" || fase === "lendo" || fase === "confirmar") && <Bot textos={textos.slice(0, falas)} digitando={fase === "pergunta" && !pronto} />}
          {(fase === "lendo" || fase === "confirmar") && <Minha>@{r.instagram}</Minha>}
          {fase === "lendo" && <Espera titulo={`Abrindo o @${r.instagram}`} passos={["Lendo a bio e os números", "Buscando os últimos reels"]} />}
          {fase === "confirmar" && perfil && <Bot textos={["Achei. É este?"]}><CartaoPerfil p={perfil} /></Bot>}
          {fase === "analisando" && <Espera titulo="Analisando o seu conteúdo" passos={r.reel ? ["Ouvindo o reel", "Avaliando o gancho", "Avaliando conteúdo e chamada"] : ["Lendo os números do perfil", "Avaliando o gancho", "Avaliando conteúdo e chamada"]} />}
          {fase === "enviando" && <Bot textos={[]} digitando />}
          {fase === "fim" && <Fechamento r={r} />}
        </div>

        {fase === "confirmar" && (
          <div className="mt-4 flex flex-wrap gap-2 pl-11">
            <button type="button" className={PRINCIPAL} onClick={() => avancar({ ...r, reel: undefined, seguidores: undefined })}>Sim, é esse</button>
            <button type="button" className={cn("min-h-12 rounded-xl border border-zinc-300 bg-white px-5 text-[15px] hover:border-emerald-600", FOCO)} onClick={() => { setPerfil(null); setTexto(`@${r.instagram}`); setFase("pergunta"); }}>Não, trocar o @</button>
          </div>
        )}

        {fase === "notas" && <div className="mt-4 pl-11"><button type="button" className={PRINCIPAL} onClick={() => setFase("pergunta")}>Continuar</button></div>}

        {pronto && (
          <div className="mt-4">
            {campoAtual && (
              <form noValidate onSubmit={(e) => { e.preventDefault(); responder(passo as "nome", texto); }}>
                <label htmlFor="resposta" className="mb-1.5 block text-sm font-medium text-zinc-600">{campoAtual.label}</label>
                <div className="flex items-center gap-2 rounded-2xl border border-zinc-300 bg-white p-1.5 pl-4 focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/20">
                  <input key={passo} ref={campo} id="resposta" value={texto} onChange={(e) => { setTexto(e.target.value); setErro(""); }} placeholder={campoAtual.placeholder} type={campoAtual.type}
                    autoComplete={campoAtual.autoComplete} autoCapitalize={passo === "nome" ? "words" : "none"} spellCheck={false} maxLength={120} aria-invalid={!!erro} aria-describedby={erro ? "erro" : undefined}
                    className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-zinc-400" />
                  <button type="submit" aria-label="Enviar resposta" disabled={!texto.trim()} className={cn(PRINCIPAL, "size-11 min-h-0 shrink-0 px-0")}><ArrowUp className="size-5" /></button>
                </div>
              </form>
            )}
            {passo === "reel" && perfil && (
              <div className="space-y-2 pl-11">
                {reels.length > 0 && <ul aria-label="Últimos reels" className="space-y-2">{reels.map((x) => <li key={x.id}><CartaoReel reel={x} onClick={() => responder("reel", x.id)} /></li>)}</ul>}
                <button type="button" onClick={pularReel} className={reels.length ? cn("min-h-11 text-sm text-zinc-600 underline underline-offset-4 hover:text-zinc-900", FOCO) : PRINCIPAL}>{reels.length ? "Seguir sem escolher um reel" : "Continuar"}</button>
              </div>
            )}
            {passo === "reel" && !perfil && <Opcoes label="Seguidores" lista={SEGUIDORES} onPick={(v) => responder("seguidores", v)} />}
            {passo === "nicho" && <Opcoes label="Área" lista={NICHOS} colunas onPick={(v) => responder("nicho", v)} />}
            {passo === "dores" && (
              <div className="pl-11">
                <div role="group" aria-label="Dificuldades" className="space-y-2">
                  {DORES.map((d) => {
                    const on = dores.includes(d.key);
                    return (
                      <button key={d.key} type="button" aria-pressed={on} disabled={!on && dores.length >= DORES_MAX} onClick={() => setDores(on ? dores.filter((x) => x !== d.key) : [...dores, d.key])}
                        className={cn("flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border bg-white px-4 py-3 text-left text-[15px] transition-colors disabled:text-zinc-400", FOCO, on ? "border-emerald-700 bg-emerald-50" : "border-zinc-200 enabled:hover:border-emerald-600")}>
                        {d.label}{on && <Check aria-hidden className="size-4 shrink-0 text-emerald-700" />}
                      </button>
                    );
                  })}
                </div>
                <button type="button" disabled={!dores.length} onClick={() => responder("dores", dores)} className={cn(PRINCIPAL, "mt-3")}>Continuar</button>
              </div>
            )}
            {passo === "renda" && <Opcoes label="Faturamento por mês" lista={RENDAS} onPick={(v) => responder("renda", v)} />}
          </div>
        )}
        {erro && <p id="erro" role="alert" className="mt-2 text-sm text-red-600">{erro}</p>}
        {fase === "falhou" && <button type="button" onClick={() => void concluir(r)} className={cn(PRINCIPAL, "mt-3")}>Tentar de novo</button>}
        {podeVoltar && <button type="button" onClick={voltar} className={cn("mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm text-zinc-600 hover:text-zinc-900", FOCO)}><Undo2 className="size-4" />Corrigir a resposta anterior</button>}
        <input type="text" name="site" value={site} onChange={(e) => setSite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] size-px" />
        {atual < 4 && (
          <p className="mt-6 text-xs leading-relaxed text-zinc-500">Ao continuar, você concorda que suas respostas e os dados públicos do seu perfil sejam guardados e usados para falar com você sobre o diagnóstico, mesmo que pare no meio. <a href="/privacidade" target="_blank" className="underline">Política de Privacidade</a>.</p>
        )}
        <div ref={fim} className="h-6" />
      </main>
    </div>
  );
}

const cortar = (t: string, n: number) => (t.length > n ? `${t.slice(0, n).trimEnd()}…` : t);

function Bot({ textos = [], digitando, children }: { textos?: string[]; digitando?: boolean; children?: ReactNode }) {
  if (!textos.length && !digitando && !children) return null;
  return (
    <div className="flex gap-2">
      <span aria-hidden className="grid size-9 shrink-0 place-items-center self-end rounded-full bg-emerald-900 text-white"><Activity className="size-4" /></span>
      <div className="min-w-0 max-w-[calc(100%-2.75rem)] space-y-2">
        {textos.map((t) => <p key={t} className="w-fit rounded-2xl rounded-bl-md border border-zinc-200 bg-white px-4 py-2.5 text-[15px] leading-relaxed">{t}</p>)}
        {children}
        {digitando && (
          <p aria-label="Digitando" className="flex w-fit gap-1 rounded-2xl rounded-bl-md border border-zinc-200 bg-white px-4 py-4">
            {[0, 150, 300].map((d) => <span key={d} style={{ animationDelay: `${d}ms` }} className="size-1.5 animate-bounce rounded-full bg-emerald-600 motion-reduce:animate-none" />)}
          </p>
        )}
      </div>
    </div>
  );
}

function Minha({ children }: { children: ReactNode }) {
  return <p className="ml-auto w-fit max-w-[85%] break-words rounded-2xl rounded-br-md bg-emerald-700 px-4 py-2.5 text-[15px] text-white">{children}</p>;
}

function Opcoes({ label, lista, onPick, colunas }: { label: string; lista: Opcao[]; onPick: (key: string) => void; colunas?: boolean }) {
  return (
    <div role="group" aria-label={label} className={cn("grid gap-2 pl-11", colunas && "sm:grid-cols-2")}>
      {lista.map((o) => <button key={o.key} type="button" onClick={() => onPick(o.key)} className={cn("min-h-12 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-left text-[15px] transition-colors hover:border-emerald-600 hover:bg-emerald-50", FOCO)}>{o.label}</button>)}
    </div>
  );
}

function CartaoPerfil({ p }: { p: Perfil }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4">
      <p className="font-medium">{p.nome || `@${p.username}`}</p>
      <p className="text-sm text-zinc-500">@{p.username}</p>
      {p.bio && <p className="mt-2 whitespace-pre-line break-words text-sm text-zinc-700">{cortar(p.bio, 160)}</p>}
      <p className="mt-3 flex flex-wrap gap-x-4 text-sm text-zinc-600">
        {p.seguidores !== null && <span><strong className="font-medium text-zinc-900">{numero(p.seguidores)}</strong> seguidores</span>}
        {p.posts !== null && <span><strong className="font-medium text-zinc-900">{numero(p.posts)}</strong> posts</span>}
      </p>
    </div>
  );
}

function CartaoReel({ reel, onClick }: { reel: Reel; onClick: () => void }) {
  const itens = [[Play, reel.views, "visualizações"], [Heart, reel.curtidas, "curtidas"], [MessageCircle, reel.comentarios, "comentários"]] as const;
  return (
    <button type="button" onClick={onClick} className={cn("w-full rounded-xl border border-zinc-200 bg-white px-4 py-3 text-left transition-colors hover:border-emerald-600 hover:bg-emerald-50", FOCO)}>
      <span className="line-clamp-2 break-words text-[15px]">{reel.legenda || "Reel sem legenda"}</span>
      <span className="mt-1.5 flex flex-wrap gap-x-4 text-sm text-zinc-500">
        {itens.map(([Icone, n, nome]) => n !== null && <span key={nome} className="inline-flex items-center gap-1"><Icone aria-hidden className="size-3.5" />{numero(n)}<span className="sr-only"> {nome}</span></span>)}
      </span>
    </button>
  );
}

/** Leitura demorada: os passos avançam sozinhos e o último espera a resposta. */
function Espera({ titulo, passos }: { titulo: string; passos: string[] }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setN((x) => Math.min(x + 1, passos.length - 1)), 4000);
    return () => clearInterval(t);
  }, [passos.length]);
  return (
    <Bot>
      <div className="rounded-2xl border border-zinc-200 bg-white p-4" data-testid="espera">
        <p className="font-medium">{titulo}</p>
        <ul className="mt-3 space-y-2 text-sm">
          {passos.map((t, i) => (
            <li key={t} className={cn("flex items-center gap-2", i > n ? "text-zinc-400" : "text-zinc-700")}>
              {i < n ? <Check aria-hidden className="size-4 text-emerald-700" /> : i === n ? <Loader2 aria-hidden className="size-4 animate-spin text-emerald-700" /> : <span className="size-4" />}{t}
            </li>
          ))}
        </ul>
      </div>
    </Bot>
  );
}

function Notas({ a, reel }: { a: AnalisePublica; reel: boolean }) {
  const validas = PILAR_KEYS.map((k) => a.notas[k]).filter((n): n is number => n !== null);
  const geral = validas.length ? validas.reduce((x, y) => x + y, 0) / validas.length : null;
  return (
    <section id="notas" data-testid="notas" aria-label="Resultado" className="scroll-mt-20 overflow-hidden rounded-2xl border border-zinc-200 bg-white">
      <div className="bg-emerald-900 px-5 py-4 text-white">
        <p className="text-sm text-white/80">{reel ? "Nota do reel" : "Nota do perfil"}</p>
        <p><span className="text-4xl font-medium tabular-nums">{geral === null ? "–" : geral.toFixed(1).replace(".", ",")}</span><span className="text-white/70"> de 10</span></p>
      </div>
      <ul className="space-y-4 px-5 py-4">
        {PILAR_KEYS.map((k) => {
          const n = a.notas[k];
          return (
            <li key={k}>
              <div className="flex items-baseline justify-between gap-3"><p className="text-sm"><strong className="font-medium">{PILARES[k].label}</strong> <span className="text-zinc-500">{PILARES[k].explica}</span></p><span className="shrink-0 text-sm tabular-nums">{n === null ? "sem dados" : `${n} de 10`}</span></div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-zinc-100"><div className={cn("h-full rounded-full", (n ?? 0) < 5 ? "bg-amber-500" : "bg-emerald-700")} style={{ width: `${(n ?? 0) * 10}%` }} /></div>
            </li>
          );
        })}
      </ul>
      <div className="border-t border-zinc-200 px-5 py-4 text-[15px] leading-relaxed">
        <p className="font-medium">O que pesa no seu gancho</p>
        <p className="mt-1 whitespace-pre-line text-zinc-700">{a.gancho}</p>
        <p className="mt-3 text-sm text-zinc-500">A explicação de conteúdo e chamada, com o que ajustar, fica para a nossa conversa no WhatsApp. {a.fonte === "ia" ? "Análise feita com inteligência artificial, a partir dos dados públicos do perfil." : "Notas estimadas pelos números públicos do perfil."}</p>
      </div>
    </section>
  );
}

function Fechamento({ r }: { r: Respostas }) {
  const escolhidas = DORES.filter((d) => r.dores?.includes(d.key));
  return (
    <div data-testid="fechamento">
      <Bot textos={[`Pronto, ${primeiroNome(r.nome ?? "")}! Você já pode começar por aqui:`]}>
        <ul className="space-y-2">
          {escolhidas.map((d) => <li key={d.key} className="rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-[15px] leading-relaxed"><strong className="block font-medium">{d.label}</strong>{d.dica}</li>)}
        </ul>
        <p className="w-fit rounded-2xl rounded-bl-md border border-zinc-200 bg-white px-4 py-2.5 text-[15px] leading-relaxed">Vamos olhar o @{r.instagram} com calma e chamar você no WhatsApp {mostrarWhatsapp(r.whatsapp ?? "")} para falar do que ajustar.</p>
      </Bot>
    </div>
  );
}
