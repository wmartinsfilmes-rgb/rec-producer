"use client";

import { useRef, useState, useTransition, type DragEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { moverPostDeDia } from "@/app/(app)/marketing/instagram/actions";
import { cn } from "@/lib/utils";

type Arrastado = { id: string; titulo: string; de: string; noInstagram: boolean; el: HTMLElement };
type Aviso = { texto: string; erro?: boolean; desfazer?: { id: string; titulo: string; de: string; para: string } };

const diaCurto = (dia: string) => `${dia.slice(8)}/${dia.slice(5, 7)}`;
const celula = (e: DragEvent) => (e.target as Element).closest<HTMLElement>("[data-day]");

/**
 * Grade do calendário: arrastar um post (`data-post`) e soltar em outro dia (`data-day`) muda a data dele.
 * Os dias e os posts continuam desenhados no servidor; aqui ficam só os eventos e o aviso com Desfazer.
 */
export function ArrastarPosts({ children, className }: { children: ReactNode; className?: string }) {
  const arrastado = useRef<Arrastado | null>(null);
  const alvo = useRef<HTMLElement | null>(null);
  const [salvando, start] = useTransition();
  const [aviso, setAviso] = useState<Aviso | null>(null);

  const marcar = (el: HTMLElement | null) => {
    if (alvo.current === el) return;
    alvo.current?.removeAttribute("data-alvo");
    el?.setAttribute("data-alvo", "");
    alvo.current = el;
  };

  const mover = (id: string, titulo: string, de: string, para: string, el?: HTMLElement) => {
    el?.setAttribute("data-movendo", "");
    setAviso({ texto: `Mudando "${titulo}" para ${diaCurto(para)}…` });
    start(async () => {
      let r;
      try {
        r = await moverPostDeDia(id, para);
      } catch {
        r = { message: "Não foi possível mudar a data agora. Recarregue a página e tente de novo." };
      }
      el?.removeAttribute("data-movendo");
      setAviso(r?.ok ? { texto: `"${titulo}" foi para ${diaCurto(para)}.`, desfazer: { id, titulo, de, para } } : { texto: r?.message ?? "Não foi possível mudar a data.", erro: true });
    });
  };

  return (
    <>
      <div
        className={className}
        onDragStart={(e) => {
          const el = (e.target as Element).closest?.<HTMLElement>("[data-post]");
          const de = celula(e)?.dataset.day;
          if (!el || !de) return;
          if (salvando) return e.preventDefault();
          arrastado.current = { id: el.dataset.post!, titulo: el.dataset.titulo ?? "", de, noInstagram: "noInstagram" in el.dataset, el };
          e.dataTransfer.effectAllowed = "move";
        }}
        onDragOver={(e) => {
          if (!arrastado.current) return;
          const c = celula(e);
          if (c) {
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
          }
          marcar(c && c.dataset.day !== arrastado.current.de ? c : null);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) marcar(null);
        }}
        onDragEnd={() => {
          marcar(null);
          arrastado.current = null;
        }}
        onDrop={(e) => {
          const a = arrastado.current;
          const para = celula(e)?.dataset.day;
          marcar(null);
          arrastado.current = null;
          if (!a) return;
          e.preventDefault();
          if (!para || para === a.de) return;
          // a pergunta abre depois que o navegador termina o arraste
          setTimeout(() => {
            if (a.noInstagram && !confirm(`"${a.titulo}" já está agendado no Instagram. Mudar para ${diaCurto(para)} também lá?`)) return;
            mover(a.id, a.titulo, a.de, para, a.el);
          });
        }}
      >
        {children}
      </div>
      {aviso && (
        <div role="status" className={cn("fixed bottom-6 left-1/2 z-50 flex max-w-[90vw] -translate-x-1/2 items-center gap-3 rounded-lg px-4 py-3 text-sm text-white shadow-lg", aviso.erro ? "bg-red-600" : "bg-zinc-900 dark:bg-zinc-700")}>
          <span>{aviso.texto}</span>
          {aviso.desfazer && (
            <button type="button" className="font-medium underline underline-offset-2" onClick={() => { const d = aviso.desfazer!; mover(d.id, d.titulo, d.para, d.de); }}>Desfazer</button>
          )}
          {!salvando && <button type="button" aria-label="Fechar aviso" onClick={() => setAviso(null)}><X className="size-4" /></button>}
        </div>
      )}
    </>
  );
}
