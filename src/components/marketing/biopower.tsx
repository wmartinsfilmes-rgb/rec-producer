"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Copy, Download, Search, Sparkles, Trash2, X, Zap } from "lucide-react";
import { avaliar, BIO_MAX, contar, LINHAS, montarBio, NOME_MAX, separarLinhas, type OpcaoBio } from "@/lib/biopower";
import { analisarPerfil, excluirBio, gerarOpcoes, puxarBioAtual, salvarBio } from "@/app/(app)/marketing/metodo-rec/biopower/actions";
import { cn } from "@/lib/utils";
import { Button, Card, Field, Input, Textarea } from "../ui";
import { normalizeUsername } from "@/lib/instagram-discovery";

type Dados = { nome: string; bio: string; link: string };

function corNota(n: number) {
  return n >= 85 ? "text-emerald-600" : n >= 60 ? "text-amber-600" : "text-red-600";
}

/** Nota + lista das regras do BioPower (verde = cumpre, vermelho = falta). */
function Avaliacao({ dados, username, nicho, titulo, soTexto }: { dados: Dados; username: string; nicho: string | null; titulo: string; soTexto?: boolean }) {
  const { checagens, nota } = avaliar({ ...dados, username, palavraChave: nicho, soTexto });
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

export function BioPowerEditor({ accountId, username, nicho, atual: atualInicial, podePuxar, podeGerar, podeSalvar }: {
  accountId: string; username: string; nicho: string | null; atual: Dados; podePuxar: boolean; podeGerar: boolean; podeSalvar: boolean;
}) {
  const router = useRouter();
  const [atual, setAtual] = useState(atualInicial);
  const [nome, setNome] = useState("");
  const [linhas, setLinhas] = useState<[string, string, string]>(["", "", ""]);
  const [link, setLink] = useState(atualInicial.link);
  const [opcoes, setOpcoes] = useState<OpcaoBio[]>([]);
  const [msg, setMsg] = useState<{ tipo: "erro" | "ok"; texto: string }>();
  const [ocupado, setOcupado] = useState<"puxar" | "gerar" | "salvar">();
  const [, startTransition] = useTransition();

  const bio = montarBio(linhas);
  const dados = { nome, bio, link };
  const temAtual = !!(atual.bio || atual.nome);

  function usar(d: { nome: string; linhas: string[] }) {
    setNome(d.nome);
    setLinhas(separarLinhas(d.linhas.join("\n")));
    setMsg(undefined);
  }

  async function puxar() {
    setOcupado("puxar");
    setMsg(undefined);
    const r = await puxarBioAtual(accountId);
    setOcupado(undefined);
    if (r.message) return setMsg({ tipo: "erro", texto: r.message });
    setAtual({ nome: r.nome ?? "", bio: r.bio ?? "", link: r.link ?? "" });
    if (r.link && !link) setLink(r.link);
    if (r.info) setMsg({ tipo: "ok", texto: r.info });
    startTransition(() => router.refresh());
  }

  async function gerar() {
    setOcupado("gerar");
    setMsg(undefined);
    const r = await gerarOpcoes(accountId, { nome: nome || atual.nome, bio: bio || atual.bio, link: link || atual.link });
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
      {msg && <p role={msg.tipo === "erro" ? "alert" : "status"} className={cn("rounded-lg border px-3 py-2 text-sm", msg.tipo === "erro" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800")}>{msg.texto}</p>}

      <Card className="p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-medium">Bio atual no Instagram</h2>
          <div className="flex flex-wrap gap-2">
            {podePuxar && <Button variant="secondary" onClick={puxar} disabled={!!ocupado}><Download className="size-4" />{ocupado === "puxar" ? "Puxando…" : "Puxar do Instagram"}</Button>}
            {temAtual && <Button variant="secondary" onClick={() => { usar({ nome: atual.nome, linhas: atual.bio.split("\n") }); if (atual.link) setLink(atual.link); }} disabled={!!ocupado}>Levar para o editor</Button>}
          </div>
        </div>
        {temAtual ? (
          <div className="grid items-start gap-6 md:grid-cols-2">
            <Previa dados={atual} username={username} />
            <Avaliacao dados={atual} username={username} nicho={nicho} titulo="Avaliação da bio atual" />
          </div>
        ) : (
          <p className="text-sm text-zinc-500">
            {podePuxar ? "Ainda não temos a bio deste perfil no sistema. Clique em Puxar do Instagram (funciona com perfis comerciais ou de criador) ou monte uma nova abaixo." : "Ainda não temos a bio deste perfil no sistema. Monte uma nova abaixo."}
          </p>
        )}
      </Card>

      <Card className="p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-medium"><Zap className="size-5 text-accent-500" />Nova bio</h2>
          {podeGerar && <Button variant="secondary" onClick={gerar} disabled={!!ocupado}><Sparkles className="size-4" />{ocupado === "gerar" ? "Escrevendo… (até 1 min)" : "Gerar 3 opções com IA"}</Button>}
        </div>

        {opcoes.length > 0 && (
          <div className="mb-6 grid gap-3 md:grid-cols-3" aria-label="Opções da IA">
            {opcoes.map((o, i) => {
              const d = { nome: o.nome, bio: montarBio(o.linhas), link };
              const { nota } = avaliar({ ...d, username, palavraChave: nicho });
              return (
                <div key={i} className="flex flex-col gap-3 rounded-xl border border-zinc-200 p-3 dark:border-zinc-700" data-testid="opcao">
                  <div className="flex items-center justify-between text-xs text-zinc-500"><span>Opção {i + 1} · {contar(d.bio)}/{BIO_MAX}</span><span className={cn("font-mono font-semibold", corNota(nota))}>{nota}/100</span></div>
                  <Previa dados={d} username={username} />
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
            <Previa dados={dados} username={username} />
            <Avaliacao dados={dados} username={username} nicho={nicho} titulo="Avaliação BioPower" />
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

/** "Analisar qualquer perfil": cola o link ou o @ de qualquer Instagram (ou a bio, se o perfil for pessoal/privado) e vê a avaliação. */
export function AnalisarPerfil({ podeBuscar }: { podeBuscar: boolean }) {
  const [alvo, setAlvo] = useState("");
  const [colada, setColada] = useState("");
  const [res, setRes] = useState<{ username: string; nome: string; bio: string; link: string; soTexto?: boolean }>();
  const [erro, setErro] = useState<string>();
  const [ocupado, setOcupado] = useState(false);

  async function analisar(e: React.FormEvent) {
    e.preventDefault();
    setErro(undefined);
    const bio = colada.replace(/\r\n?/g, "\n").trim();
    if (bio) {
      // Bio colada: avalia só o texto (nome e link não vêm junto e ficam fora da nota).
      return setRes({ username: normalizeUsername(alvo) ?? "perfil", nome: "", bio, link: "", soTexto: true });
    }
    if (!alvo.trim()) return setErro(podeBuscar ? "Cole o link ou o @ do perfil." : "Cole a bio do perfil.");
    if (!normalizeUsername(alvo)) return setErro("Esse link não parece de um perfil do Instagram. Use algo como instagram.com/perfil ou @perfil.");
    setOcupado(true);
    const r = await analisarPerfil(alvo);
    setOcupado(false);
    if (r.message) return setErro(`${r.message} Se quiser, cole a bio no campo abaixo.`);
    setRes(r.perfil);
  }

  return (
    <Card className="mt-6 p-5">
      <h2 className="mb-1 flex items-center gap-2 text-lg font-medium"><Search className="size-5 text-accent-500" />Analisar qualquer perfil</h2>
      <p className="mb-4 text-sm text-zinc-600 dark:text-zinc-400">Cole o link ou o @ de qualquer Instagram (empresa ou pessoa) para ver a nota da bio. Nada é salvo.</p>
      <form onSubmit={analisar} className="space-y-3">
        {erro && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{erro}</p>}
        <div className="flex flex-wrap gap-2">
          <Input aria-label="Link ou @ do Instagram" value={alvo} onChange={(e) => setAlvo(e.target.value)} placeholder="https://www.instagram.com/perfil ou @perfil" maxLength={300} className="min-w-64 flex-1" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
          <Button type="submit" disabled={ocupado}>{ocupado ? "Analisando…" : "Analisar"}</Button>
        </div>
        <details className="text-sm" open={!podeBuscar}>
          <summary className="cursor-pointer text-zinc-600">{podeBuscar ? "Perfil pessoal ou privado? Cole a bio" : "Cole a bio do perfil"}</summary>
          <Textarea aria-label="Bio colada" className="mt-2" rows={4} maxLength={600} value={colada} onChange={(e) => setColada(e.target.value)} placeholder="Cole aqui o texto da bio, com as quebras de linha." />
          <p className="mt-1 text-xs text-zinc-500">{podeBuscar ? "O Instagram só libera a bio de perfis comerciais ou de criador. Com a bio colada, o sistema avalia o texto e não busca nada." : "A busca automática pelo @ ainda não está ligada neste sistema."}</p>
        </details>
      </form>
      {res && (
        <div className="mt-5 grid items-start gap-6 md:grid-cols-2" data-testid="analise">
          <Previa dados={res} username={res.username} />
          <Avaliacao dados={res} username={res.username} nicho={null} titulo={res.soTexto ? "Avaliação da bio colada" : `Avaliação de @${res.username}`} soTexto={res.soTexto} />
        </div>
      )}
    </Card>
  );
}
