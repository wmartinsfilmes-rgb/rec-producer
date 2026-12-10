"use client";

import { useMemo, useState } from "react";
import { countWords, narrationOnly } from "@/lib/roteiro";
import { cn } from "@/lib/utils";

/** Roteiro com duas visualizações (narração + cenas, ou só narração), copiar e baixar .txt. */
export function RoteiroViewer({ content, model, fileName }: { content: string; model: string; fileName: string }) {
  const [modo, setModo] = useState<"completo" | "narracao">("completo");
  const [copied, setCopied] = useState(false);
  const text = useMemo(() => (modo === "narracao" ? narrationOnly(content) : content), [modo, content]);
  const words = useMemo(() => countWords(narrationOnly(content)), [content]);

  async function copy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileName}${modo === "narracao" ? "-narracao" : ""}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const btn = "h-9 rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900";
  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-4 flex flex-wrap items-center gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <h2 className="text-lg font-medium">Roteiro</h2>
        <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs text-zinc-500 dark:bg-zinc-800">{new Intl.NumberFormat("pt-BR").format(words)} palavras · {model}</span>
        <div className="ml-auto flex flex-wrap gap-2">
          <div role="radiogroup" aria-label="Visualização" className="inline-flex rounded-lg border border-zinc-200 p-0.5 text-sm dark:border-zinc-700">
            {([["completo", "Narração + cenas"], ["narracao", "Só narração"]] as const).map(([k, l]) => (
              <button key={k} type="button" role="radio" aria-checked={modo === k} onClick={() => setModo(k)}
                className={cn("rounded-md px-3 py-1.5", modo === k ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900" : "text-zinc-600")}>{l}</button>
            ))}
          </div>
          <button type="button" onClick={copy} className={btn}>{copied ? "Copiado!" : "Copiar"}</button>
          <button type="button" onClick={download} className={btn}>Baixar .txt</button>
        </div>
      </div>
      <div data-testid="texto-roteiro" className="max-h-[70vh] overflow-y-auto whitespace-pre-wrap rounded-xl border border-zinc-200 p-5 text-[15px] leading-relaxed dark:border-zinc-800">{text}</div>
    </section>
  );
}
