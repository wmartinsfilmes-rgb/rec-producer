"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Copy, Search, Sparkles, Trash2, X, Zap } from "lucide-react";
import { avaliar, BIO_MAX, contar, LINHAS, montarBio, NOME_MAX, separarLinhas, type OpcaoBio } from "@/lib/biopower";
import { analisarPerfil, excluirBio, gerarOpcoes, salvarBio } from "@/app/(app)/marketing/metodo-rec/biopower/actions";
import { cn } from "@/lib/utils";
import { Button, Card, Field, Input } from "../ui";
import { normalizeUsername } from "@/lib/instagram-discovery";

type Dados = { nome: string; bio: string; link: string };

function corNota(n: number) {
  return n >= 85 ? "text-emerald-600" : n >= 60 ? "text-amber-600" : "text-red-600";
}

/** Nota + lista das regras do BioPower (verde = cumpre, vermelho = falta). */
function Avaliacao({ dados, username, nicho, titulo }: { dados: Dados; username: string; nicho: string | null; titulo: string }) {
  const { checagens, nota } = avaliar({ ...dados, username, palavraChave: nicho });
  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-medium">{titulo}</h3>
        <span className={cn("font-mono text-2xl font-semibold", corNota(nota))} data-testid="nota">{nota}<span className="text-sm text-zinc-400">/100</span></span>
      </div>
      <ul className="space-y-1.5 text-sm">
        {checagens.map((c) => (
          <li key={c.key} className="flex gap-2">
            {c.ok ? <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-label="ok" /> : <X className="mt-0.5 size-4 shrink-0 text-red-500" aria-label="falta" />}
            <span>
              <span className={c.ok ? "text-zinc-700 dark:text-zinc-300" : "font-medium"}>{c.label}</span>
              {!c.ok && <span className="block text-xs text-zinc-500">{c.dica}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Prévia parecida com o topo do perfil no Instagram (sem foto). */
function Previa({ dados, username }: { dados: Dados; username: string }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4 text-[13px] leading-snug text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100" data-testid="previa">
      <p className="mb-2 font-semibold">@{username}</p>
      <p className="font-semibold">{dados.nome || <span className="text-zinc-400">Nome</span>}</p>
      <p className="whitespace-pre-line">{dados.bio || <span className="text-zinc-400">Bio</span>}</p>
      {dados.link && <p className="font-medium text-blue-900 dark:text-blue-300">{dados.link.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</p>}
    </div>
  );
}

function Contador({ n, max }: { n: number; max: number }) {
  return <span className={cn("font-mono text-xs", n > max ? "font-semibold text-red-600" : "text-zinc-500")}>{n}/{max}</span>;
}

async function copiar(texto: string) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}

export function BioPowerEditor({ accountId, username, nicho, atual: atualInicial, podeGerar, podeSalvar }: {
  accountId: string; username: string; nicho: string | null; atual: Dados; podeGerar: boolean; podeSalvar: boolean;
}) {
  const router = useRouter();
  const atual = atualInicial;
  const [nome, setNome] = useState("");
  const [linhas, setLinhas] = useState<[string, string, string]>(["", "", ""]);
  const [link, setLink] = useState(atualInicial.link);
  const [opcoes, setOpcoes] = useState<OpcaoBio[]>([]);
  const [msg, setMsg] = useState<{ tipo: "erro" | "ok"; texto: string }>();
  const [ocupado, setOcupado] = useState<"gerar" | "salvar">();
  const [base, setBase] = useState<Consultado>();
  const [, startTransition] = useTransition();

  const bio = montarBio(linhas);
  const dados = { nome, bio, link };
  // Com um perfil consultado como base, a prévia e a avaliação usam o @ dele.
  const outroPerfil = !!base && base.username.toLowerCase() !== username.toLowerCase();
  const userPrevia = base?.username ?? username;
  const nichoAval = outroPerfil ? null : nicho;

  function usar(d: { nome: string; linhas: string[] }) {
    setNome(d.nome);
    setLinhas(separarLinhas(d.linhas.join("\n")));
    setMsg(undefined);
  }

  /** Vem de "Analisar qualquer perfil": leva nome, bio e link para a Nova bio e, se pedido, já gera as opções. */
  function usarConsultado(p: Consultado, gerarJa: boolean) {
    setBase(p);
    setNome(p.nome);
    setLinhas(separarLinhas(p.bio));
    setLink(p.link);
    setOpcoes([]);
    setMsg(undefined);
    document.getElementById("nova-bio")?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (gerarJa) void gerar(p);
  }

  async function gerar(b: Consultado | undefined = base) {
    setOcupado("gerar");
    setMsg(undefined);
    const r = b
      ? await gerarOpcoes(accountId, { nome: b.nome, bio: b.bio, link: b.link }, b)
      : await gerarOpcoes(accountId, { nome: nome || atual.nome, bio: bio || atual.bio, link: link || atual.link });
    setOcupado(undefined);
    if (r.message) return setMsg({ tipo: "erro", texto: r.message });
    setOpcoes(r.opcoes ?? []);
    if (r.info) setMsg({ tipo: "ok", texto: r.info });
  }

  async function salvar() {
    setOcupado("salvar");
    setMsg(undefined);
    const r = await salvarBio(accountId, dados);
    setOcupado(undefined);
    if (r.message) return setMsg({ tipo: "erro", texto: r.message });
    setMsg({ tipo: "ok", texto: r.info ?? "Bio salva." });
    startTransition(() => router.refresh());
  }

  async function copiarBio() {
    const ok = await copiar(bio);
    setMsg(ok ? { tipo: "ok", texto: "Bio copiada. Cole no Instagram em Editar perfil › Bio (o nome vai no campo Nome)." } : { tipo: "erro", texto: "Não consegui copiar. Selecione o texto da prévia e copie." });
  }

  return (
    <div className="space-y-6">
      <AnalisarPerfil onUsar={podeGerar || podeSalvar ? usarConsultado : undefined} podeGerar={podeGerar} ocupado={ocupado === "gerar"} />
      {msg && <p role={msg.tipo === "erro" ? "alert" : "status"} className={cn("rounded-lg border px-3 py-2 text-sm", msg.tipo === "erro" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800")}>{msg.texto}</p>}

      <Card className="scroll-mt-4 p-5" id="nova-bio">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-medium"><Zap className="size-5 text-accent-500" />Nova bio</h2>
          {podeGerar && <Button variant="secondary" onClick={() => gerar()} disabled={!!ocupado}><Sparkles className="size-4" />{ocupado === "gerar" ? "Escrevendo… (até 1 min)" : "Gerar 3 opções com IA"}</Button>}
        </div>

        {base && (
          <p className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-brand-100 bg-brand-50 px-3 py-2 text-sm text-brand-900 dark:border-brand-800 dark:bg-brand-900 dark:text-brand-100" data-testid="base">
            <span>Base: bio de <b>@{base.username}</b> (consultada pelo link). A IA escreve a partir dela.</span>
            <button type="button" className="ml-auto text-xs underline" onClick={() => { setBase(undefined); setOpcoes([]); }}>Voltar para @{username}</button>
          </p>
        )}

        {opcoes.length > 0 && (
          <div className="mb-6 grid gap-3 md:grid-cols-3" aria-label="Opções da IA">
            {opcoes.map((o, i) => {
              const d = { nome: o.nome, bio: montarBio(o.linhas), link };
              const { nota } = avaliar({ ...d, username: userPrevia, palavraChave: nichoAval });
              return (
                <div key={i} className="flex flex-col gap-3 rounded-xl border border-zinc-200 p-3 dark:border-zinc-700" data-testid="opcao">
                  <div className="flex items-center justify-between text-xs text-zinc-500"><span>Opção {i + 1} · {contar(d.bio)}/{BIO_MAX}</span><span className={cn("font-mono font-semibold", corNota(nota))}>{nota}/100</span></div>
                  <Previa dados={d} username={userPrevia} />
                  <Button variant="secondary" onClick={() => usar(o)}>Usar esta</Button>
                </div>
              );
            })}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            <Field label="Nome (campo Nome do Instagram)" htmlFor="bp-nome" hint="Pesa mais na busca que a bio. Formato: Nome · palavra do nicho.">
              <div className="relative">
                <Input id="bp-nome" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Ana Lima · Nutricionista Esportiva" maxLength={120} className="pr-16" />
                <span className="absolute right-3 top-2"><Contador n={contar(nome)} max={NOME_MAX} /></span>
              </div>
            </Field>
            {LINHAS.map((l, i) => (
              <Field key={l.key} label={l.label} htmlFor={`bp-${l.key}`} hint={l.dica}>
                <Input id={`bp-${l.key}`} value={linhas[i]} maxLength={150}
                  onChange={(e) => setLinhas((old) => { const n = [...old] as [string, string, string]; n[i] = e.target.value; return n; })} />
              </Field>
            ))}
            <Field label="Link da bio" htmlFor="bp-link" hint="Página que converte: WhatsApp, agenda, cardápio, site. Rápida e com a oferta no topo.">
              <Input id="bp-link" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://..." maxLength={300} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
            </Field>
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-auto text-sm">Bio: <Contador n={contar(bio)} max={BIO_MAX} /></span>
              <Button variant="secondary" onClick={copiarBio} disabled={!bio}><Copy className="size-4" />Copiar bio</Button>
              {podeSalvar && <Button onClick={salvar} disabled={!!ocupado || !bio || !nome.trim()}>{ocupado === "salvar" ? "Salvando…" : "Salvar bio"}</Button>}
            </div>
          </div>
          <div className="space-y-5">
            <Previa dados={dados} username={userPrevia} />
            <Avaliacao dados={dados} username={userPrevia} nicho={nichoAval} titulo="Avaliação BioPower" />
          </div>
        </div>
      </Card>

      <details className="rounded-xl border border-zinc-200 bg-white p-5 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
        <summary className="cursor-pointer font-medium text-zinc-900 dark:text-zinc-100">Como funciona a fórmula BioPower</summary>
        <ul className="mt-3 list-disc space-y-1.5 pl-5">
          <li>A visita olha o perfil por uns 2 segundos: a bio precisa responder &quot;isso é pra mim?&quot; numa leitura.</li>
          <li><b>Linha 1, quem é:</b> o que faz e para quem, com a palavra do nicho escrita. A busca do Instagram lê o texto da bio.</li>
          <li><b>Linha 2, prova:</b> credencial, número real, diferencial ou posição que separa dos perfis parecidos. Só o que for verdade.</li>
          <li><b>Linha 3, chamada:</b> uma única ação apontando para o link. Sem ela, a bio é um cartaz e não uma vitrine.</li>
          <li><b>Nome (64 caracteres):</b> a busca olha o nome primeiro, depois a bio, depois o @. Use &quot;Nome · palavra do nicho&quot;.</li>
          <li><b>Bio (150 caracteres):</b> espaços, emojis e quebras de linha contam. No máximo 1 emoji por linha, no começo.</li>
          <li><b>Corte:</b> frase motivacional, cidade (a não ser negócio local), &quot;DM para parcerias&quot;, hashtags e @ de outras contas.</li>
          <li><b>Link:</b> a bio ganha o clique, a página do link converte. Ela precisa abrir rápido e mostrar a oferta no topo.</li>
          <li>O Instagram não deixa sistemas trocarem a bio: copie daqui e cole em Editar perfil. No Android, colar pode juntar as linhas; se acontecer, edite pelo site do Instagram.</li>
        </ul>
        <p className="mt-3 text-xs text-zinc-500">Base: guia &quot;Instagram Bio Ideas That Convert (2026)&quot;, Creator Lane.</p>
      </details>
    </div>
  );
}

export function BiosSalvas({ bios, podeExcluir }: { bios: { id: string; nome: string; bio: string; link: string | null; nota: number; quando: string }[]; podeExcluir: boolean }) {
  const router = useRouter();
  const [copiada, setCopiada] = useState<string>();
  const [erro, setErro] = useState<string>();
  if (!bios.length) return null;
  return (
    <Card className="mt-6">
      <h2 className="border-b border-zinc-100 px-5 py-3 text-lg font-medium dark:border-zinc-800">Bios salvas</h2>
      {erro && <p role="alert" className="mx-5 mt-3 text-sm text-red-700">{erro}</p>}
      <ul className="divide-y divide-zinc-100 dark:divide-zinc-800" aria-label="Bios salvas">
        {bios.map((b) => (
          <li key={b.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
            <div className="min-w-0 text-sm">
              <p className="font-semibold">{b.nome}</p>
              <p className="whitespace-pre-line">{b.bio}</p>
              {b.link && <p className="text-blue-900 dark:text-blue-300">{b.link}</p>}
              <p className="mt-1 text-xs text-zinc-500">{b.quando} · nota <span className={cn("font-mono font-semibold", corNota(b.nota))}>{b.nota}</span></p>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={async () => setCopiada((await copiar(b.bio)) ? b.id : undefined)}><Copy className="size-4" />{copiada === b.id ? "Copiada" : "Copiar"}</Button>
              {podeExcluir && (
                <Button variant="ghost" aria-label="Excluir bio" onClick={async () => {
                  if (!confirm("Excluir esta bio da lista?")) return;
                  const r = await excluirBio(b.id);
                  if (r.message) return setErro(r.message);
                  router.refresh();
                }}><Trash2 className="size-4" /></Button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** "Analisar qualquer perfil": cola o link ou o @ de qualquer Instagram e vê a avaliação da bio (nada é salvo). */
type Consultado = { username: string; nome: string; bio: string; link: string };

export function AnalisarPerfil({ onUsar, podeGerar = false, ocupado: gerando = false }: { onUsar?: (p: Consultado, gerar: boolean) => void; podeGerar?: boolean; ocupado?: boolean }) {
  const [alvo, setAlvo] = useState("");
  const [res, setRes] = useState<Consultado>();
  const [erro, setErro] = useState<string>();
  const [ocupado, setOcupado] = useState(false);

  async function analisar(e: React.FormEvent) {
    e.preventDefault();
    setErro(undefined);
    if (!alvo.trim()) return setErro("Cole o link ou o @ do perfil.");
    if (!normalizeUsername(alvo)) return setErro("Esse link não parece de um perfil do Instagram. Use algo como instagram.com/perfil ou @perfil.");
    setOcupado(true);
    const r = await analisarPerfil(alvo);
    setOcupado(false);
    if (r.message) return setErro(r.message);
    setRes(r.perfil);
  }

  return (
    <Card className="mb-6 p-5">
      <h2 className="mb-1 flex items-center gap-2 text-lg font-medium"><Search className="size-5 text-accent-500" />Analisar qualquer perfil</h2>
      <p className="mb-4 text-sm text-zinc-600 dark:text-zinc-400">Cole o link ou o @ de qualquer Instagram comercial ou de criador para ver a nota da bio. Nada é salvo.</p>
      <form onSubmit={analisar} className="space-y-3">
        {erro && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{erro}</p>}
        <div className="flex flex-wrap gap-2">
          <Input aria-label="Link ou @ do Instagram" value={alvo} onChange={(e) => setAlvo(e.target.value)} placeholder="https://www.instagram.com/perfil ou @perfil" maxLength={300} className="min-w-64 flex-1" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
          <Button type="submit" disabled={ocupado}>{ocupado ? "Analisando…" : "Analisar"}</Button>
        </div>
      </form>
      {res && (
        <div className="mt-5 grid items-start gap-6 md:grid-cols-2" data-testid="analise">
          <Previa dados={res} username={res.username} />
          <Avaliacao dados={res} username={res.username} nicho={null} titulo={`Avaliação de @${res.username}`} />
        </div>
      )}
      {res && onUsar && (
        <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-zinc-100 pt-4 dark:border-zinc-800">
          <Button variant="secondary" onClick={() => onUsar(res, false)}>Levar para a Nova bio</Button>
          {podeGerar && <Button onClick={() => onUsar(res, true)} disabled={gerando}><Sparkles className="size-4" />{gerando ? "Escrevendo… (até 1 min)" : `Gerar opções com IA para @${res.username}`}</Button>}
        </div>
      )}
    </Card>
  );
}
