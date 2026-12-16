"use client";

import { useState } from "react";
import { ArrowDown, ExternalLink } from "lucide-react";
import { duracao, taxaEngajamento, type PostMetrica } from "@/lib/instagram-metricas";
import { cn } from "@/lib/utils";

const nf = new Intl.NumberFormat("pt-BR");
const dataCurta = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

type Coluna = { id: string; label: string; titulo?: string; valor: (p: PostMetrica) => number | null; fmt?: (n: number) => string };
const COLUNAS: Coluna[] = [
  { id: "alcance", label: "Alcance", titulo: "Contas que viram o post", valor: (p) => p.alcance },
  { id: "views", label: "Visualiz.", titulo: "Visualizações", valor: (p) => p.visualizacoes },
  { id: "curtidas", label: "Curtidas", valor: (p) => p.curtidas },
  { id: "comentarios", label: "Coment.", titulo: "Comentários", valor: (p) => p.comentarios },
  { id: "compart", label: "Compart.", titulo: "Compartilhamentos (envios)", valor: (p) => p.compartilhamentos },
  { id: "salvos", label: "Salvos", valor: (p) => p.salvos },
  { id: "engaj", label: "Engaj.", titulo: "Curtidas + comentários + compartilhamentos + salvos, sobre o alcance", valor: taxaEngajamento, fmt: (n) => `${n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%` },
  { id: "perfil", label: "Visitas", titulo: "Visitas ao perfil vindas do post (fotos e carrosséis)", valor: (p) => p.visitasPerfil },
  { id: "seg", label: "Seguidores", titulo: "Seguidores ganhos pelo post (o Instagram não informa em Reels)", valor: (p) => p.seguidores },
  { id: "tempo", label: "Tempo", titulo: "Reels: tempo médio assistido por reprodução", valor: (p) => p.tempoMedioMs, fmt: duracao },
  { id: "pulos", label: "Pulou 3s", titulo: "Reels: % que pulou nos 3 primeiros segundos (estimativa da Meta)", valor: (p) => p.pulos, fmt: (n) => `${Math.round(n)}%` },
];

/** Tabela com os números de cada post do período; clica no título da coluna para ordenar. */
export function InsightsPosts({ posts }: { posts: PostMetrica[] }) {
  const [ordem, setOrdem] = useState("data");
  // só as colunas que o Instagram mandou para algum post
  const cols = COLUNAS.filter((c) => posts.some((p) => c.valor(p) != null));
  const lista = [...posts].sort((a, b) =>
    ordem === "data" ? (b.publicadoEm ?? "").localeCompare(a.publicadoEm ?? "") : (COLUNAS.find((c) => c.id === ordem)!.valor(b) ?? -1) - (COLUNAS.find((c) => c.id === ordem)!.valor(a) ?? -1),
  );
  const th = (id: string, label: string, titulo?: string, alinhar = "text-right") => (
    <th key={id} className={cn("whitespace-nowrap px-2 py-2.5 font-mono text-[10px] font-normal uppercase tracking-[0.04em] text-zinc-500 first:pl-5 last:pr-5", alinhar)} title={titulo}>
      <button type="button" onClick={() => setOrdem(id)} className={cn("inline-flex items-center gap-1 uppercase hover:text-zinc-900 dark:hover:text-white", ordem === id && "text-zinc-900 dark:text-white")}>
        {label}{ordem === id && <ArrowDown className="size-3" />}
      </button>
    </th>
  );
  return (
    <div className="-mx-5 overflow-x-auto">
      <table className="w-full min-w-[48rem] text-sm" data-testid="insights-posts">
        <thead>
          <tr className="border-b border-zinc-200 dark:border-zinc-800">
            {th("data", "Post", undefined, "text-left")}
            {cols.map((c) => th(c.id, c.label, c.titulo))}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {lista.map((p) => (
            <tr key={p.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
              <td className="max-w-64 py-2.5 pl-5 pr-2">
                {p.link ? (
                  <a href={p.link} target="_blank" rel="noopener noreferrer" className="group inline-flex max-w-full items-center gap-1 font-medium hover:underline">
                    <span className="truncate">{p.texto || "(sem legenda)"}</span><ExternalLink className="size-3 shrink-0 text-zinc-400" />
                  </a>
                ) : <span className="block truncate font-medium">{p.texto || "(sem legenda)"}</span>}
                <p className="text-xs text-zinc-500">{p.formato}{p.publicadoEm && ` · ${dataCurta.format(new Date(p.publicadoEm))}`}</p>
              </td>
              {cols.map((c) => {
                const v = c.valor(p);
                return <td key={c.id} className="whitespace-nowrap px-2 py-2.5 text-right tabular-nums last:pr-5">{v == null ? <span className="text-zinc-300 dark:text-zinc-600">—</span> : c.fmt ? c.fmt(v) : nf.format(v)}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
