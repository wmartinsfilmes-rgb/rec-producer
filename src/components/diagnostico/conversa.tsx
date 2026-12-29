"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUp, Check, ChevronLeft } from "lucide-react";
import {
  conferir, DORES, mostrarWhatsapp, NICHOS, numero, PASSOS, PILAR_KEYS, PILARES, primeiroNome, RENDAS, SEGUIDORES,
  type AnalisePublica, type ChavePasso, type Opcao, type Perfil, type Reel, type Respostas,
} from "@/lib/diagnostico";
import { cn } from "@/lib/utils";

const FOCO = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";
const PRINCIPAL = cn("inline-flex min-h-14 w-full items-center justify-center rounded-full bg-white px-6 text-lg font-semibold tracking-tight text-[#04314a] transition-opacity hover:opacity-90 disabled:opacity-50", FOCO);
const LINK = cn("min-h-11 text-base text-[#d9f1fc] underline underline-offset-4 hover:text-white", FOCO);

type Campo = { label: string; placeholder: string; type: "text" | "tel" | "email"; autoComplete: string };
const CAMPOS: Partial<Record<ChavePasso, Campo>> = {
  nome: { label: "Seu nome", placeholder: "Qual é o seu nome?", type: "text", autoComplete: "name" },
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

/** Diagnóstico: uma pergunta por tela, com leitura do perfil no meio e o fechamento no fim. Visual minimalista aprovado pelo Wellington em 29/12. */
export function Conversa() {
  const [r, setR] = useState<Respostas>({});
  const [atual, setAtual] = useState(0);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [analise, setAnalise] = useState<AnalisePublica | null>(null);
  const [fase, setFase] = useState<"pergunta" | "lendo" | "confirmar" | "analisando" | "notas" | "enviando" | "falhou" | "fim">("pergunta");
  const [texto, setTexto] = useState("");
  const [dores, setDores] = useState<string[]>([]);
  const [site, setSite] = useState("");
  const [erro, setErro] = useState("");
  const campo = useRef<HTMLInputElement>(null);
  const topo = useRef<HTMLHeadingElement>(null);
  const ref = useRef("");
  const fila = useRef<Promise<unknown>>(Promise.resolve());

  const passo = PASSOS[atual] as ChavePasso | undefined;
  const nome = primeiroNome(r.nome ?? "");
  const reels = perfil?.reels ?? [];

  const pronto = fase === "pergunta" && !!passo;

  // A cada tela nova, volta ao topo e leva o foco para o campo ou para o título (leitor de tela).
  const abriu = useRef(false);
  useEffect(() => {
    if (!abriu.current) { abriu.current = true; return; }
    window.scrollTo(0, 0);
    (campo.current ?? topo.current)?.focus({ preventScroll: true });
  }, [atual, fase]);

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
    setAtual(atual - 1);
  }
  // Depois das notas não dá para voltar: elas já foram feitas com as respostas de antes.
  const podeVoltar = atual > 0 && ((pronto && !(passo === "dores" && analise)) || fase === "falhou");

  const titulo = (): ReactNode => {
    if (fase === "lendo") return <>Abrindo o <B>@{r.instagram}</B></>;
    if (fase === "confirmar") return <>Achei. <B>É este?</B></>;
    if (fase === "analisando") return <>Analisando o <B>seu conteúdo</B></>;
    if (fase === "notas") return r.reel ? <>Nota do seu <B>reel</B></> : <>Nota do seu <B>perfil</B></>;
    if (fase === "enviando") return <>Só um <B>instante</B></>;
    if (fase === "falhou") return <>Quase <B>lá</B></>;
    if (fase === "fim") return <>Você <B>aparece para gravar.</B> Eu <B>cuido de todo o resto.</B></>;
    switch (passo!) {
      case "nome": return <>O que <B>trava</B> o seu <B>Instagram?</B></>;
      case "whatsapp": return <>{nome}, qual é o seu <B>WhatsApp?</B></>;
      case "email": return <>E o seu melhor <B>e-mail?</B></>;
      case "instagram": return <>Qual é o <B>@ do perfil?</B></>;
      case "reel": return !perfil ? <>Quantos <B>seguidores</B> ele tem?</> : reels.length ? <>Escolha um <B>reel</B> para eu analisar</> : <>Vou usar os <B>dados do perfil</B></>;
      case "nicho": return <>Em qual <B>área</B> o perfil atua?</>;
      case "dores": return <>O que mais <B>pesa</B> na hora de <B>produzir?</B></>;
      case "renda": return <>Quanto o seu negócio <B>fatura por mês?</B></>;
    }
  };
  const apoio = !pronto ? null
    : passo === "whatsapp" ? "É por lá que eu falo com você sobre o resultado."
    : passo === "instagram" ? "Vou abrir ele aqui."
    : passo === "reel" && !perfil ? "Não consegui abrir esse perfil. Isso acontece com perfis pessoais ou privados. Vamos seguir assim mesmo."
    : passo === "reel" && !reels.length ? "Não achei reels recentes nele."
    : passo === "dores" ? "Escolha quantas quiser." : null;
  const abertura = pronto && passo === "nome";
  const campoAtual = pronto ? CAMPOS[passo] : undefined;

  return (
    <div className="min-h-dvh bg-gradient-to-b from-[#0270a9] to-[#077bb1] text-white [color-scheme:dark]">
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-7 pb-7 pt-7">
        <div className="mb-8 flex h-8 shrink-0 items-center justify-between text-[15px] text-[#d3eefb]">
          {podeVoltar ? <button type="button" onClick={voltar} aria-label="Corrigir a resposta anterior" className={cn("-ml-3 grid size-11 place-items-center rounded-full text-white hover:bg-white/10", FOCO)}><ChevronLeft className="size-6" strokeWidth={1.7} /></button> : <span />}
          <span>{fase === "fim" ? "Seu diagnóstico" : atual === 0 ? "Leva 2 minutos" : <span data-testid="progresso">{Math.min(fase === "notas" || fase === "analisando" ? atual : atual + 1, PASSOS.length)} de {PASSOS.length}</span>}</span>
        </div>

        <div key={`${atual}-${fase}`} className="flex flex-1 flex-col motion-safe:animate-[diag-entra_.35s_ease-out] sm:flex-none">
          <h1 ref={topo} tabIndex={-1} className={cn("text-balance break-words font-medium tracking-[-.04em] text-[#a9dff7] outline-none", abertura ? "text-[44px] leading-[1.06]" : "text-[34px] leading-[1.12]")}>{titulo()}</h1>
          {apoio && <p className="mt-3 text-[17px] leading-normal text-[#d9f1fc]">{apoio}</p>}

          {abertura && <div className="grid flex-1 place-items-center py-10"><Ilustracao /></div>}

          {campoAtual && (
            <form noValidate className={cn(!abertura && "mt-9")} onSubmit={(e) => { e.preventDefault(); responder(passo as "nome", texto); }}>
              <label htmlFor="resposta" className="sr-only">{campoAtual.label}</label>
              <div className="flex h-16 items-center gap-2 rounded-full border border-white/50 bg-[#045a8c]/40 pl-6 pr-2 focus-within:border-white focus-within:ring-1 focus-within:ring-white">
                <input ref={campo} id="resposta" value={texto} onChange={(e) => { setTexto(e.target.value); setErro(""); }} placeholder={campoAtual.placeholder} type={campoAtual.type}
                  autoComplete={campoAtual.autoComplete} autoCapitalize={passo === "nome" ? "words" : "none"} spellCheck={false} maxLength={120} aria-invalid={!!erro} aria-describedby={erro ? "erro" : undefined}
                  className="h-full min-w-0 flex-1 bg-transparent text-lg tracking-tight outline-none placeholder:text-[#d3eefb]" />
                <button type="submit" aria-label="Enviar resposta" disabled={!texto.trim()} className={cn("grid size-12 shrink-0 place-items-center rounded-full bg-white text-[#04314a] disabled:opacity-60", FOCO)}><ArrowUp className="size-5" /></button>
              </div>
            </form>
          )}

          {(fase === "lendo" || fase === "analisando" || fase === "enviando") && <Espera texto={fase === "lendo" ? "Lendo a bio, os números e os últimos reels." : fase === "analisando" ? (r.reel ? "Estou ouvindo o reel e avaliando o gancho, o conteúdo e a chamada." : "Estou lendo os números do perfil.") : "Guardando as suas respostas."} />}

          {fase === "confirmar" && perfil && <>
            <CartaoPerfil p={perfil} />
            <Rodape>
              <button type="button" className={PRINCIPAL} onClick={() => avancar({ ...r, reel: undefined, seguidores: undefined })}>Sim, é esse</button>
              <button type="button" className={cn(LINK, "mt-3 w-full")} onClick={() => { setPerfil(null); setTexto(`@${r.instagram}`); setFase("pergunta"); }}>Não, trocar o @</button>
            </Rodape>
          </>}

          {pronto && passo === "reel" && perfil && (reels.length > 0 ? <>
            <ul aria-label="Últimos reels" className="mt-6">{reels.map((x) => <li key={x.id}><LinhaReel reel={x} onClick={() => responder("reel", x.id)} /></li>)}</ul>
            <button type="button" onClick={pularReel} className={cn(LINK, "mt-5 self-start")}>Seguir sem escolher um reel</button>
          </> : <Rodape><button type="button" onClick={pularReel} className={PRINCIPAL}>Continuar</button></Rodape>)}
          {pronto && passo === "reel" && !perfil && <Opcoes label="Seguidores" lista={SEGUIDORES} onPick={(v) => responder("seguidores", v)} />}
          {pronto && passo === "nicho" && <Opcoes label="Área" lista={NICHOS} colunas onPick={(v) => responder("nicho", v)} />}
          {pronto && passo === "renda" && <Opcoes label="Faturamento por mês" lista={RENDAS} onPick={(v) => responder("renda", v)} />}
          {pronto && passo === "dores" && <>
            <div role="group" aria-label="Dificuldades" className="mt-5">
              {DORES.map((d) => {
                const on = dores.includes(d.key);
                return (
                  <button key={d.key} type="button" aria-pressed={on} onClick={() => setDores(on ? dores.filter((x) => x !== d.key) : [...dores, d.key])} className={cn(LINHA, on && "font-semibold text-white")}>
                    {d.label}{on && <Check aria-hidden className="size-5 shrink-0" />}
                  </button>
                );
              })}
            </div>
            <Rodape><button type="button" disabled={!dores.length} onClick={() => responder("dores", dores)} className={PRINCIPAL}>Continuar</button></Rodape>
          </>}

          {fase === "notas" && analise && <>
            <Notas a={analise} />
            <Rodape><button type="button" className={PRINCIPAL} onClick={() => setFase("pergunta")}>Continuar</button></Rodape>
          </>}
          {fase === "fim" && <Fechamento r={r} />}

          {erro && <p id="erro" role="alert" className="mt-4 text-[17px] font-semibold">{erro}</p>}
          {fase === "falhou" && <Rodape><button type="button" onClick={() => void concluir(r)} className={PRINCIPAL}>Tentar de novo</button></Rodape>}
          {campoAtual && <p className={cn("text-[13px] leading-relaxed text-[#d9f1fc]", abertura ? "mt-4" : "mt-8")}>Ao continuar, você concorda que suas respostas e os dados públicos do seu perfil sejam guardados e usados para falar com você sobre o diagnóstico, mesmo que pare no meio. <a href="/privacidade" target="_blank" className="underline underline-offset-2">Política de Privacidade</a>.</p>}
        </div>
        <input type="text" name="site" value={site} onChange={(e) => setSite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] size-px" />
      </main>
    </div>
  );
}

const LINHA = cn("flex min-h-[60px] w-full items-center justify-between gap-3 border-b border-white/25 py-3 text-left text-xl leading-tight tracking-tight text-[#d9f1fc] transition-colors enabled:hover:text-white disabled:opacity-60", FOCO);
const cortar = (t: string, n: number) => (t.length > n ? `${t.slice(0, n).trimEnd()}…` : t);

/** Parte do título em branco; o resto fica em azul-claro. */
const B = ({ children }: { children: ReactNode }) => <span className="text-white">{children}</span>;

/** Botão no pé da tela no celular; logo abaixo do conteúdo no computador. */
const Rodape = ({ children }: { children: ReactNode }) => <div className="mt-auto pt-10 text-center">{children}</div>;

/** A única imagem da página: um reel com uma curtida, sem o logotipo do Instagram. */
function Ilustracao() {
  return (
    <svg aria-hidden viewBox="0 0 184 260" className="h-[min(260px,32dvh)]">
      <rect x="2" y="2" width="152" height="256" rx="32" fill="#fff" fillOpacity=".1" stroke="#fff" strokeOpacity=".55" strokeWidth="1.5" />
      <path d="M63 106q0-5 5-2.500l32 21.500q4 3 0 6l-32 21q-5 3-5-2z" fill="#fff" />
      <path transform="translate(154 38) scale(.62)" d="M0 34C-13 24-36 8-36-13C-36-26-27-34-17-34C-9-34-3-30 0-23C3-30 9-34 17-34C27-34 36-26 36-13C36 8 13 24 0 34Z" fill="#ff4d74" />
    </svg>
  );
}

function Opcoes({ label, lista, onPick, colunas }: { label: string; lista: Opcao[]; onPick: (key: string) => void; colunas?: boolean }) {
  return (
    <div role="group" aria-label={label} className={cn("mt-5", colunas && "grid grid-cols-2 gap-x-6")}>
      {lista.map((o) => <button key={o.key} type="button" onClick={() => onPick(o.key)} className={cn(LINHA, colunas && "text-[17px]")}>{o.label}</button>)}
    </div>
  );
}

function CartaoPerfil({ p }: { p: Perfil }) {
  return (
    <div className="mt-8 border-y border-white/25 py-6">
      <p className="text-xl font-semibold tracking-tight">{p.nome || `@${p.username}`}</p>
      <p className="text-[#d9f1fc]">@{p.username}</p>
      {p.bio && <p className="mt-3 whitespace-pre-line break-words text-base leading-normal text-[#d9f1fc]">{cortar(p.bio, 160)}</p>}
      <p className="mt-4 flex flex-wrap gap-x-5 text-[#d9f1fc]">
        {p.seguidores !== null && <span><strong className="font-semibold text-white">{numero(p.seguidores)}</strong> seguidores</span>}
        {p.posts !== null && <span><strong className="font-semibold text-white">{numero(p.posts)}</strong> posts</span>}
      </p>
    </div>
  );
}

function LinhaReel({ reel, onClick }: { reel: Reel; onClick: () => void }) {
  const dado = reel.views !== null ? `${numero(reel.views)} visualizações` : reel.curtidas !== null ? `${numero(reel.curtidas)} curtidas` : null;
  return (
    <button type="button" onClick={onClick} className={cn(LINHA, "flex-col items-start justify-center gap-1 text-white")}>
      <span className="line-clamp-2 break-words text-[17px] leading-snug">{reel.legenda || "Reel sem legenda"}</span>
      {dado && <span className="text-[15px] tracking-normal text-[#d3eefb]">{dado}</span>}
    </button>
  );
}

function Espera({ texto }: { texto: string }) {
  return (
    <div role="status" data-testid="espera" className="mt-10">
      <div className="h-1 overflow-hidden rounded-full bg-white/20"><div className="h-full w-1/3 rounded-full bg-white motion-safe:animate-[diag-espera_1.6s_ease-in-out_infinite]" /></div>
      <p className="mt-5 text-[17px] leading-normal text-[#d9f1fc]">{texto}</p>
    </div>
  );
}

function Notas({ a }: { a: AnalisePublica }) {
  const validas = PILAR_KEYS.map((k) => a.notas[k]).filter((n): n is number => n !== null);
  const geral = validas.length ? validas.reduce((x, y) => x + y, 0) / validas.length : null;
  const ARCO = Math.PI * 120;
  return (
    <section data-testid="notas" aria-label="Resultado" className="mt-9">
      <div className="relative mx-auto w-64">
        <svg aria-hidden viewBox="0 -6 260 140" className="w-full" fill="none" stroke="#fff" strokeWidth="16" strokeLinecap="round">
          <path d="M10 124A120 120 0 0 1 250 124" strokeOpacity=".2" />
          {geral !== null && geral > 0 && <path d="M10 124A120 120 0 0 1 250 124" strokeDasharray={`${(ARCO * geral) / 10} 999`} />}
        </svg>
        <p className="absolute inset-x-0 bottom-0 text-center text-7xl font-medium leading-none tracking-[-.05em]">{geral === null ? "–" : geral.toFixed(1).replace(".", ",")}<span className="sr-only"> de 10</span></p>
      </div>
      <ul className="mt-8 grid grid-cols-3 text-center">
        {PILAR_KEYS.map((k) => <li key={k} className="text-[15px] text-[#d3eefb]"><span className="block text-[34px] font-medium leading-tight tracking-tight text-white">{a.notas[k] ?? "–"}<span className="sr-only">{a.notas[k] === null ? "sem dados" : " de 10"}</span></span>{PILARES[k].label}</li>)}
      </ul>
      <p className="mt-9 text-lg font-semibold tracking-tight">O que pesa no seu gancho</p>
      <p className="mt-1 whitespace-pre-line text-[17px] leading-normal text-[#e3f5fd]">{a.gancho}</p>
      <p className="mt-4 text-[13px] leading-relaxed text-[#d9f1fc]">{a.fonte === "ia" ? "Análise feita com inteligência artificial, a partir dos dados públicos do perfil." : "Notas estimadas pelos números públicos do perfil."}</p>
    </section>
  );
}

function Fechamento({ r }: { r: Respostas }) {
  return (
    <div data-testid="fechamento" className="flex flex-1 flex-col">
      <ul className="mt-9 border-t border-white/25">
        {DORES.filter((d) => r.dores?.includes(d.key)).map((d) => <li key={d.key} className="border-b border-white/25 py-5"><p className="text-xl font-semibold tracking-tight">{d.servico}</p><p className="mt-1 text-[17px] leading-normal text-[#d9f1fc]">{d.texto}</p></li>)}
      </ul>
      <div className="mt-auto pt-12">
        <h2 className="text-balance text-[34px] font-medium leading-[1.12] tracking-[-.04em] text-[#a9dff7]">Agora só falta uma coisa: <B>começar!</B></h2>
        <p className="mt-4 text-[17px] leading-normal text-[#d9f1fc]">Você cuida do seu negócio. Eu cuido da sua produção de conteúdo.</p>
        <p className="mt-6 text-xl font-semibold tracking-tight">Vamos tirar esse projeto do papel?</p>
        <p className="mt-2 text-[17px] leading-normal text-[#d9f1fc]">Vou chamar você no WhatsApp <span className="whitespace-nowrap">{mostrarWhatsapp(r.whatsapp ?? "")}.</span></p>
      </div>
    </div>
  );
}
