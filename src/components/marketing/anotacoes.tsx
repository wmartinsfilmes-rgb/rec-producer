"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, useTransition } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { excluirAnotacao, marcarAplicada } from "@/app/(app)/marketing/anotacoes/actions";
import { apagarRascunho, guardarRascunho, lerRascunho, ouvirRascunhos, type Campos } from "@/lib/anotacao-rascunho";
import { CURSO_MAX, filtrarAnotacoes, TEXTO_MAX, TITULO_MAX, type Anotacao, type Situacao } from "@/lib/anotacoes";
import { isStaleVersionError, reloadOnceForNewVersion } from "@/lib/stale-version";
import { cn } from "@/lib/utils";
import { Alert, Badge, Button, Card, Field, Input, Select, Textarea } from "@/components/ui";

const SEM_CONEXAO = "Não deu para falar com o sistema. Confira a internet e tente de novo.";
const longa = (t: string) => t.length > 600 || t.split("\n").length > 8;

type Resposta = { ok?: boolean; message?: string; errors?: Record<string, string> };

/** Envia para o sistema. Falha de conexão ou do servidor é tentada mais uma vez antes de avisar. */
async function enviar(corpo: { id: string; nova: boolean; dados: Campos }, tentativa = 1): Promise<Resposta> {
  let status = 0;
  try {
    const r = await fetch("/api/marketing/anotacoes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
    // Sem sessão, o sistema manda para a tela de entrar.
    if (r.redirected) return { message: "Sua sessão terminou. Entre no sistema em outra aba e salve de novo aqui." };
    status = r.status;
    if (r.headers.get("content-type")?.includes("application/json")) return (await r.json()) as Resposta;
  } catch {}
  if (tentativa < 2 && (status === 0 || status >= 500)) {
    await new Promise((ok) => setTimeout(ok, 1500));
    return enviar(corpo, tentativa + 1);
  }
  return { message: status ? `O sistema não conseguiu salvar (erro ${status}). Tente de novo.` : SEM_CONEXAO };
}

function Formulario({ inicial, cursos, onFechar }: { inicial?: Anotacao; cursos: string[]; onFechar: (salvou: boolean) => void }) {
  const chave = inicial?.id ?? "nova";
  const base = { titulo: inicial?.titulo ?? "", curso: inicial?.curso ?? "", texto: inicial?.texto ?? "" };
  const [rascunho] = useState(() => lerRascunho(chave));
  const [id] = useState(() => inicial?.id ?? rascunho?.novoId ?? crypto.randomUUID());
  const [d, setCampos] = useState<Campos>(rascunho ? { titulo: rascunho.titulo, curso: rascunho.curso, texto: rascunho.texto } : base);
  const [guardado, setGuardado] = useState(!!rascunho);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState<string>();
  const [salvando, iniciar] = useTransition();
  const mudou = d.titulo !== base.titulo || d.curso !== base.curso || d.texto !== base.texto;

  function setD(novo: Campos) {
    setCampos(novo);
    setGuardado(guardarRascunho(chave, { ...novo, novoId: inicial ? undefined : id }));
  }

  function fechar(salvou: boolean) {
    apagarRascunho(chave);
    onFechar(salvou);
  }

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro(undefined);
    setErros({});
    iniciar(async () => {
      const r = await enviar({ id, nova: !inicial, dados: d });
      if (r.ok) return fechar(true);
      setErros(r.errors ?? {});
      setErro(r.message);
    });
  }

  return (
    <Card className="p-5">
      <form onSubmit={salvar} className="space-y-4" aria-label={inicial ? "Editar anotação" : "Nova anotação"}>
        {erro && <Alert>{erro}{guardado && " Seu texto está guardado neste navegador."}</Alert>}
        {rascunho && !erro && <Alert tone="info">Este texto ainda não foi salvo no sistema. Continue de onde parou.</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Título" htmlFor="an-titulo" error={erros.titulo}>
            <Input id="an-titulo" autoFocus value={d.titulo} maxLength={TITULO_MAX} onChange={(e) => setD({ ...d, titulo: e.target.value })} />
          </Field>
          <Field label="Curso (opcional)" htmlFor="an-curso" error={erros.curso}>
            <Input id="an-curso" list="an-cursos" value={d.curso} maxLength={CURSO_MAX} onChange={(e) => setD({ ...d, curso: e.target.value })} />
            <datalist id="an-cursos">{cursos.map((c) => <option key={c} value={c} />)}</datalist>
          </Field>
        </div>
        <Field label="Anotação" htmlFor="an-texto" error={erros.texto}>
          <Textarea id="an-texto" value={d.texto} maxLength={TEXTO_MAX} onChange={(e) => setD({ ...d, texto: e.target.value })} className="min-h-56" />
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" disabled={salvando} onClick={() => (!mudou || confirm("Descartar o que você escreveu e ainda não salvou?")) && fechar(false)}>Cancelar</Button>
          <Button type="submit" disabled={salvando}>{salvando ? "Salvando…" : "Salvar anotação"}</Button>
        </div>
      </form>
    </Card>
  );
}

export function Anotacoes({ lista, pode }: { lista: Anotacao[]; pode: { criar: boolean; editar: boolean; excluir: boolean } }) {
  /** "nova", o id em edição ou nada. Só um formulário aberto por vez. */
  const [aberto, setAberto] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [curso, setCurso] = useState("");
  const [situacao, setSituacao] = useState<Situacao>("todas");
  const [inteiras, setInteiras] = useState<string[]>([]);
  const [erro, setErro] = useState<string>();
  const [ocupado, iniciar] = useTransition();
  const router = useRouter();
  const temRascunho = useSyncExternalStore(ouvirRascunhos, () => lerRascunho("nova") !== null, () => false);

  const cursos = [...new Set(lista.flatMap((a) => (a.curso ? [a.curso] : [])))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  // Se o curso escolhido deixou de existir (editado ou excluído), o filtro volta para todos.
  const cursoAtivo = cursos.includes(curso) ? curso : "";
  const filtradas = filtrarAnotacoes(lista, { busca, curso: cursoAtivo, situacao });
  // A anotação em edição continua na tela mesmo que o filtro mude, para não perder o texto.
  const visiveis = lista.filter((a) => a.id === aberto || filtradas.includes(a));

  function agir(fn: () => Promise<{ ok?: boolean; message?: string }>) {
    setErro(undefined);
    iniciar(async () => {
      try {
        const r = await fn();
        if (r.message) setErro(r.message);
      } catch (e) {
        // Aba aberta antes de uma publicação: recarrega para pegar a versão nova (rascunhos ficam guardados).
        if (isStaleVersionError(e) && reloadOnceForNewVersion()) return;
        setErro(SEM_CONEXAO);
      }
    });
  }

  function fechar(salvou: boolean) {
    if (salvou) iniciar(() => router.refresh());
    // Nota nova sempre aparece depois de salva, mesmo com filtro ligado.
    if (salvou && aberto === "nova") { setBusca(""); setCurso(""); setSituacao("todas"); }
    setAberto(null);
  }

  return (
    <div className="space-y-4">
      {(lista.length > 0 || pode.criar) && (
        <div className="flex flex-wrap items-center gap-2">
          {lista.length > 0 && (
            <>
              <Input type="search" aria-label="Buscar nas anotações" placeholder="Buscar nas anotações" value={busca} onChange={(e) => setBusca(e.target.value)} className="w-full sm:w-64" />
              {cursos.length > 0 && (
                <Select aria-label="Curso" value={cursoAtivo} onChange={(e) => setCurso(e.target.value)} className="w-auto max-w-56">
                  <option value="">Todos os cursos</option>
                  {cursos.map((c) => <option key={c}>{c}</option>)}
                </Select>
              )}
              <Select aria-label="Situação" value={situacao} onChange={(e) => setSituacao(e.target.value as Situacao)} className="w-auto">
                <option value="todas">Todas</option>
                <option value="aplicar">A aplicar</option>
                <option value="aplicadas">Já aplicadas</option>
              </Select>
            </>
          )}
          {pode.criar && <Button className="sm:ml-auto" disabled={aberto !== null} onClick={() => setAberto("nova")}><Plus className="size-4" />{temRascunho && aberto !== "nova" ? "Continuar anotação" : "Nova anotação"}</Button>}
        </div>
      )}
      {erro && <Alert>{erro}</Alert>}
      {aberto === "nova" && <Formulario cursos={cursos} onFechar={fechar} />}

      {visiveis.length ? (
        <ul className="space-y-3" aria-label="Anotações">
          {visiveis.map((a) => {
            if (a.id === aberto) return <li key={a.id}><Formulario inicial={a} cursos={cursos} onFechar={fechar} /></li>;
            const cortada = longa(a.texto) && !inteiras.includes(a.id);
            return (
              <li key={a.id}>
                <Card className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-lg font-medium break-words">{a.titulo}</h2>
                      <p className="mt-0.5 text-xs text-zinc-500">{a.curso ? `${a.curso} · ` : ""}{a.quando}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {pode.editar && <Button variant="ghost" className="px-2.5" aria-label={`Editar ${a.titulo}`} disabled={aberto !== null} onClick={() => setAberto(a.id)}><Pencil className="size-4" /></Button>}
                      {pode.excluir && <Button variant="ghost" className="px-2.5" aria-label={`Excluir ${a.titulo}`} disabled={ocupado} onClick={() => confirm(`Excluir a anotação "${a.titulo}"?`) && agir(() => excluirAnotacao(a.id))}><Trash2 className="size-4" /></Button>}
                    </div>
                  </div>
                  <p className={cn("mt-3 whitespace-pre-line break-words text-sm leading-relaxed", cortada && "line-clamp-6")}>{a.texto}</p>
                  {longa(a.texto) && (
                    <button type="button" className="mt-1 text-sm text-brand-600 hover:underline" onClick={() => setInteiras(cortada ? [...inteiras, a.id] : inteiras.filter((i) => i !== a.id))}>
                      {cortada ? "Ver tudo" : "Ver menos"}
                    </button>
                  )}
                  <div className="mt-4">
                    {pode.editar ? (
                      <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
                        <input type="checkbox" className="size-4 accent-emerald-600" checked={a.aplicada} disabled={ocupado} onChange={(e) => { const v = e.target.checked; agir(() => marcarAplicada(a.id, v)); }} />
                        Já apliquei
                      </label>
                    ) : a.aplicada && <Badge tone="green">Aplicada</Badge>}
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      ) : aberto !== "nova" && (
        <Card className="p-5 text-sm text-zinc-500">{lista.length ? "Nenhuma anotação com esse filtro." : "Nenhuma anotação ainda."}</Card>
      )}
    </div>
  );
}
