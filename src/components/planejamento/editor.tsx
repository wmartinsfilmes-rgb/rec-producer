"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Pencil, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { salvarPlanejamento } from "@/app/(app)/planejamento/actions";
import { FONTES, FONTE_KEYS, MESES, SWOT_CAIXAS, type Automaticos, type Fonte, type Linha, type PlanejamentoDados } from "@/lib/planejamento";
import { Alert, Button, Card, Input, Select, Textarea, inputClass } from "@/components/ui";
import { cn } from "@/lib/utils";

const SWOT_CORES: Record<(typeof SWOT_CAIXAS)[number]["key"], string> = {
  forcas: "bg-emerald-50 border-emerald-100 dark:bg-emerald-950/40 dark:border-emerald-900",
  fraquezas: "bg-red-50 border-red-100 dark:bg-red-950/40 dark:border-red-900",
  oportunidades: "bg-sky-50 border-sky-100 dark:bg-sky-950/40 dark:border-sky-900",
  ameacas: "bg-amber-50 border-amber-100 dark:bg-amber-950/40 dark:border-amber-900",
};

const novoId = () => Math.random().toString(36).slice(2, 10);
const linhaVazia = (): Linha => ({ id: novoId(), nome: "", meta: "", atual: "", meses: Array(12).fill(""), destaque: false, fonte: "manual" });

/** Valores em dinheiro somem com o "olhinho" de ocultar valores, como no resto do sistema. */
const ehDinheiro = (l: Linha, v: string) => v.includes("R$") || l.fonte === "receita" || l.fonte === "ticket" || /receita|faturamento|ticket|lucro|meta mensal/i.test(l.nome);

function Secao({ numero, titulo, children, className }: { numero: number; titulo: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={className}>
      <h2 className="mb-4 text-xl font-medium tracking-tight">
        {numero}. {titulo}
      </h2>
      {children}
    </section>
  );
}

function Vazio({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-zinc-400">{children}</p>;
}

/** Lista de itens (um por linha) com adicionar, remover e reordenar. */
function ListaEditor({ itens, onChange, placeholder, rotulo }: { itens: string[]; onChange: (v: string[]) => void; placeholder: string; rotulo: string }) {
  const set = (i: number, v: string) => onChange(itens.map((x, j) => (j === i ? v : x)));
  return (
    <div className="space-y-2">
      {itens.map((item, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <span aria-hidden className="text-zinc-400">•</span>
          <Input aria-label={`${rotulo} ${i + 1}`} value={item} onChange={(e) => set(i, e.target.value)} placeholder={placeholder} maxLength={500} className="bg-white/80" />
          <button type="button" title="Remover" aria-label={`Remover ${rotulo.toLowerCase()} ${i + 1}`} onClick={() => onChange(itens.filter((_, j) => j !== i))} className="rounded-md p-1.5 text-zinc-400 hover:bg-black/5 hover:text-red-600">
            <X className="size-4" />
          </button>
        </div>
      ))}
      {itens.length < 30 && (
        <button type="button" onClick={() => onChange([...itens, ""])} className="inline-flex items-center gap-1 text-sm text-brand-700 hover:underline">
          <Plus className="size-4" /> Adicionar {rotulo.toLowerCase()}
        </button>
      )}
    </div>
  );
}

function ListaVer({ itens, vazio, negrito }: { itens: string[]; vazio: string; negrito?: boolean }) {
  const cheios = itens.filter((i) => i.trim());
  if (!cheios.length) return <Vazio>{vazio}</Vazio>;
  return (
    <ul className={cn("list-disc space-y-1.5 pl-5 text-sm", negrito && "font-medium")}>
      {cheios.map((i, k) => (
        <li key={k}>{i}</li>
      ))}
    </ul>
  );
}

/** Tabela de acompanhamento (KPIs ou Ações): nome, meta anual, atual e os 12 meses. */
function Tabela({
  linhas,
  editando,
  onChange,
  automaticos,
  comFonte,
  rotuloNome,
  rotuloMeta,
}: {
  linhas: Linha[];
  editando: boolean;
  onChange: (v: Linha[]) => void;
  automaticos: Automaticos;
  comFonte: boolean;
  rotuloNome: string;
  rotuloMeta: string;
}) {
  const set = (i: number, patch: Partial<Linha>) => onChange(linhas.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const mover = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= linhas.length) return;
    const v = [...linhas];
    [v[i], v[j]] = [v[j], v[i]];
    onChange(v);
  };
  const valores = (l: Linha) => (l.fonte !== "manual" ? automaticos[l.fonte] : { meses: l.meses, atual: l.atual });
  const th = "whitespace-nowrap border-b border-zinc-200 bg-zinc-50 px-3 py-2 text-left text-xs font-medium text-zinc-600 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-300";
  const td = "border-b border-zinc-100 px-3 py-2 align-top text-sm dark:border-zinc-800";
  const celula = "h-8 min-w-[5.5rem] px-2 text-sm";

  if (!editando && !linhas.length) return <Vazio>Nenhuma linha ainda.</Vazio>;

  return (
    <div className="space-y-3">
      <Card className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className={th}>{rotuloNome}</th>
              <th className={th}>{rotuloMeta}</th>
              <th className={th}>Atual</th>
              {MESES.map((m) => (
                <th key={m} className={th}>
                  {m}
                </th>
              ))}
              {editando && <th className={th}><span className="sr-only">Opções da linha</span></th>}
            </tr>
          </thead>
          <tbody>
            {linhas.map((l, i) => {
              const v = valores(l);
              const auto = l.fonte !== "manual";
              const linhaCls = l.destaque ? "bg-emerald-50/70 dark:bg-emerald-950/30" : "";
              const nomeLinha = l.nome || `linha ${i + 1}`;
              if (!editando) {
                return (
                  <tr key={l.id} className={linhaCls}>
                    <td className={cn(td, "whitespace-nowrap font-medium")}>
                      {l.nome}
                      {auto && (
                        <span title={`Calculado: ${FONTES[l.fonte]}`} className="ml-1.5 inline-flex align-middle text-brand-600">
                          <RefreshCw className="size-3" aria-label="automático" />
                        </span>
                      )}
                    </td>
                    <td className={cn(td, "whitespace-nowrap font-semibold", ehDinheiro(l, l.meta) && "valor")}>{l.meta}</td>
                    <td className={cn(td, "whitespace-nowrap font-semibold", ehDinheiro(l, v.atual) && "valor")}>{v.atual}</td>
                    {v.meses.map((m, k) => (
                      <td key={k} className={cn(td, "whitespace-nowrap tabular-nums", ehDinheiro(l, m) && "valor")}>
                        {m}
                      </td>
                    ))}
                  </tr>
                );
              }
              return (
                <tr key={l.id} className={linhaCls}>
                  <td className={td}>
                    <Input aria-label={`Nome da ${nomeLinha}`} value={l.nome} onChange={(e) => set(i, { nome: e.target.value })} maxLength={80} placeholder="Nome" className={cn(celula, "min-w-48")} />
                    {comFonte && (
                      <Select aria-label={`De onde vêm os números da ${nomeLinha}`} value={l.fonte} onChange={(e) => set(i, { fonte: e.target.value as Fonte })} className="mt-1.5 h-8 min-w-48 text-xs">
                        {FONTE_KEYS.map((f) => (
                          <option key={f} value={f}>
                            {FONTES[f]}
                          </option>
                        ))}
                      </Select>
                    )}
                  </td>
                  <td className={td}>
                    <Input aria-label={`Meta da ${nomeLinha}`} value={l.meta} onChange={(e) => set(i, { meta: e.target.value })} maxLength={40} className={cn(celula, "min-w-32")} />
                  </td>
                  <td className={td}>
                    {auto ? (
                      <span className="block px-2 py-1.5 text-sm text-zinc-500">{v.atual || "—"}</span>
                    ) : (
                      <Input aria-label={`Atual da ${nomeLinha}`} value={l.atual} onChange={(e) => set(i, { atual: e.target.value })} maxLength={40} className={cn(celula, "min-w-32")} />
                    )}
                  </td>
                  {MESES.map((m, k) =>
                    auto ? (
                      <td key={m} className={cn(td, "whitespace-nowrap text-zinc-500")}>
                        <span className="block px-2 py-1.5">{v.meses[k] || "—"}</span>
                      </td>
                    ) : (
                      <td key={m} className={td}>
                        <Input
                          aria-label={`${m} da ${nomeLinha}`}
                          value={l.meses[k]}
                          onChange={(e) => set(i, { meses: l.meses.map((x, j) => (j === k ? e.target.value : x)) })}
                          maxLength={40}
                          className={celula}
                        />
                      </td>
                    ),
                  )}
                  <td className={cn(td, "whitespace-nowrap")}>
                    <div className="flex items-center gap-0.5">
                      <button type="button" title="Subir" aria-label={`Subir ${nomeLinha}`} disabled={i === 0} onClick={() => mover(i, -1)} className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800">
                        <ArrowUp className="size-4" />
                      </button>
                      <button type="button" title="Descer" aria-label={`Descer ${nomeLinha}`} disabled={i === linhas.length - 1} onClick={() => mover(i, 1)} className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800">
                        <ArrowDown className="size-4" />
                      </button>
                      <label className="ml-1 inline-flex cursor-pointer items-center gap-1 text-xs text-zinc-600" title="Pinta a linha de verde">
                        <input type="checkbox" checked={l.destaque} onChange={(e) => set(i, { destaque: e.target.checked })} className="size-3.5 accent-emerald-600" />
                        Destacar
                      </label>
                      <button type="button" title="Excluir linha" aria-label={`Excluir ${nomeLinha}`} onClick={() => onChange(linhas.filter((_, j) => j !== i))} className="ml-1 rounded-md p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600">
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
      {editando && linhas.length < 40 && (
        <Button type="button" variant="secondary" onClick={() => onChange([...linhas, linhaVazia()])}>
          <Plus className="size-4" /> Adicionar linha
        </Button>
      )}
    </div>
  );
}

export function PlanejamentoEditor({
  ano,
  inicial,
  novo,
  automaticos,
  podeEditar,
}: {
  ano: number;
  inicial: PlanejamentoDados;
  novo: boolean;
  automaticos: Automaticos;
  podeEditar: boolean;
}) {
  const router = useRouter();
  const [salvo, setSalvo] = useState(inicial);
  const [dados, setDados] = useState(inicial);
  const [editando, setEditando] = useState(novo && podeEditar);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const alterado = useMemo(() => JSON.stringify(dados) !== JSON.stringify(salvo), [dados, salvo]);

  useEffect(() => {
    if (!alterado) return;
    const onLeave = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [alterado]);

  const set = <K extends keyof PlanejamentoDados>(k: K, v: PlanejamentoDados[K]) => setDados((d) => ({ ...d, [k]: v }));

  function gravar(proximo: PlanejamentoDados, depois?: () => void) {
    setErro(null);
    setAviso(null);
    start(async () => {
      const r = await salvarPlanejamento(ano, proximo);
      if (!r.ok) {
        setErro(r.message ?? "Não foi possível salvar.");
        return;
      }
      setSalvo(proximo);
      setDados(proximo);
      depois?.();
      setAviso("Planejamento salvo.");
      router.refresh();
    });
  }

  /** Fora da edição, marcar um objetivo como feito já salva. */
  function marcarObjetivo(i: number, feito: boolean) {
    const proximo = { ...salvo, objetivos: salvo.objetivos.map((o, j) => (j === i ? { ...o, feito } : o)) };
    setDados(proximo);
    gravar(proximo);
  }

  const swot = dados.swot;

  return (
    <div className="space-y-10 pb-24">
      {podeEditar && !editando && (
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" onClick={() => { setAviso(null); setEditando(true); }}>
            <Pencil className="size-4" /> Editar planejamento
          </Button>
          {aviso && <span className="text-sm text-emerald-700">{aviso}</span>}
          {erro && <Alert>{erro}</Alert>}
        </div>
      )}

      <Secao numero={1} titulo="Diagnóstico de Situação (SWOT)">
        <div className="grid gap-5 md:grid-cols-2">
          {SWOT_CAIXAS.map((c) => (
            <div key={c.key} className={cn("rounded-xl border p-4", SWOT_CORES[c.key])}>
              <h3 className="mb-2 text-sm font-semibold">{c.titulo}</h3>
              {editando ? (
                <ListaEditor rotulo="Item" itens={swot[c.key]} onChange={(v) => set("swot", { ...swot, [c.key]: v })} placeholder={`Escreva um item de ${c.titulo.toLowerCase()}`} />
              ) : (
                <ListaVer itens={swot[c.key]} vazio="Nada escrito ainda." />
              )}
            </div>
          ))}
        </div>
      </Secao>

      <div className="grid gap-10 md:grid-cols-2">
        <Secao
          numero={2}
          titulo={
            editando ? (
              <span className="inline-flex flex-wrap items-center gap-2">
                Pilar estratégico
                <Input aria-label="Área do pilar estratégico" value={dados.pilarTitulo} onChange={(e) => set("pilarTitulo", e.target.value)} placeholder="ex.: Comercial" maxLength={60} className="h-8 w-40 text-base" />
              </span>
            ) : (
              <>Pilar estratégico{dados.pilarTitulo ? ` (${dados.pilarTitulo})` : ""}</>
            )
          }
        >
          {editando ? (
            <ListaEditor rotulo="Pilar" itens={dados.pilares} onChange={(v) => set("pilares", v)} placeholder="Escreva um pilar" />
          ) : (
            <ListaVer itens={dados.pilares} vazio="Nenhum pilar ainda." negrito />
          )}
          <h3 className="mb-3 mt-6 text-lg font-medium">Como alcançar?</h3>
          {editando ? (
            <ListaEditor rotulo="Caminho" itens={dados.comoAlcancar} onChange={(v) => set("comoAlcancar", v)} placeholder="Como chegar lá" />
          ) : (
            <ListaVer itens={dados.comoAlcancar} vazio="Nada escrito ainda." />
          )}
        </Secao>

        <Secao numero={3} titulo="Objetivos SMART">
          <p className="mb-3 text-sm text-zinc-600 dark:text-zinc-400">
            <b>S</b> (específico), <b>M</b> (mensurável), <b>A</b> (atingível), <b>R</b> (relevante) e <b>T</b> (temporal).
          </p>
          {editando ? (
            <div className="space-y-2">
              {dados.objetivos.map((o, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input type="checkbox" aria-label={`Objetivo ${i + 1} cumprido`} checked={o.feito} onChange={(e) => set("objetivos", dados.objetivos.map((x, j) => (j === i ? { ...x, feito: e.target.checked } : x)))} className="size-4 accent-brand-600" />
                  <Input aria-label={`Objetivo ${i + 1}`} value={o.texto} onChange={(e) => set("objetivos", dados.objetivos.map((x, j) => (j === i ? { ...x, texto: e.target.value } : x)))} placeholder="ex.: Faturar R$ X até dezembro" maxLength={300} />
                  <button type="button" title="Remover" aria-label={`Remover objetivo ${i + 1}`} onClick={() => set("objetivos", dados.objetivos.filter((_, j) => j !== i))} className="rounded-md p-1.5 text-zinc-400 hover:bg-black/5 hover:text-red-600">
                    <X className="size-4" />
                  </button>
                </div>
              ))}
              {dados.objetivos.length < 30 && (
                <button type="button" onClick={() => set("objetivos", [...dados.objetivos, { texto: "", feito: false }])} className="inline-flex items-center gap-1 text-sm text-brand-700 hover:underline">
                  <Plus className="size-4" /> Adicionar objetivo
                </button>
              )}
            </div>
          ) : dados.objetivos.some((o) => o.texto.trim()) ? (
            <ul className="space-y-2">
              {dados.objetivos.map((o, i) =>
                o.texto.trim() ? (
                  <li key={i}>
                    <label className={cn("flex items-start gap-2 text-sm", podeEditar && "cursor-pointer")}>
                      <input type="checkbox" checked={o.feito} disabled={!podeEditar || pending} onChange={(e) => marcarObjetivo(i, e.target.checked)} className="mt-0.5 size-4 accent-brand-600" />
                      <span className={cn(o.feito && "text-zinc-400 line-through")}>{o.texto}</span>
                    </label>
                  </li>
                ) : null,
              )}
            </ul>
          ) : (
            <Vazio>Nenhum objetivo ainda.</Vazio>
          )}
        </Secao>
      </div>

      <Secao numero={4} titulo="KPIs de Acompanhamento">
        {editando && (
          <p className="mb-3 text-sm text-zinc-500">
            Em cada linha dá para escolher se os números são digitados ou calculados pelo sistema (Financeiro, CRM ou Comercial). Os calculados aparecem com <RefreshCw className="inline size-3 text-brand-600" />.
          </p>
        )}
        <Tabela linhas={dados.kpis} editando={editando} onChange={(v) => set("kpis", v)} automaticos={automaticos} comFonte rotuloNome="KPI" rotuloMeta="Meta anual" />
      </Secao>

      <Secao numero={5} titulo="Ações">
        <Tabela linhas={dados.acoes} editando={editando} onChange={(v) => set("acoes", v)} automaticos={automaticos} comFonte={false} rotuloNome="Ação" rotuloMeta="Meta ano" />
      </Secao>

      {(editando || dados.notas.trim()) && (
        <Secao numero={6} titulo="Anotações">
          {editando ? (
            <Textarea aria-label="Anotações" value={dados.notas} onChange={(e) => set("notas", e.target.value)} maxLength={5000} rows={4} placeholder="Observações livres sobre o planejamento do ano (opcional)" className={cn(inputClass, "h-auto py-2")} />
          ) : (
            <p className="whitespace-pre-line text-sm text-zinc-700 dark:text-zinc-300">{dados.notas}</p>
          )}
        </Secao>
      )}

      {editando && (
        <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-t border-zinc-200 bg-white/95 px-4 py-3 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95">
          <Button type="button" disabled={pending || (!alterado && !novo)} onClick={() => gravar(dados, () => setEditando(false))}>
            {pending ? "Salvando…" : "Salvar planejamento"}
          </Button>
          {!novo && (
            <Button type="button" variant="secondary" disabled={pending} onClick={() => { setDados(salvo); setErro(null); setEditando(false); }}>
              Cancelar
            </Button>
          )}
          {alterado && <span className="text-sm text-zinc-500">Alterações ainda não salvas.</span>}
          {erro && <Alert>{erro}</Alert>}
        </div>
      )}
    </div>
  );
}
