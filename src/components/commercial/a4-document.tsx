"use client";

import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { paginate } from "@/lib/a4";

export type A4Block = { key: string; node: ReactNode; item?: boolean };

// Medidas da folha em mm. A arte (public/brand/folha-a4.png) já traz a logomarca e os cantos.
const PAGE_W = 210;
const PAGE_H = 297;
const SIDE = 12.5;
const TOP = 42;
const BOTTOM = 20;
const CONTENT_W = PAGE_W - 2 * SIDE;
const CONTENT_H = PAGE_H - TOP - BOTTOM;
const PAGE_W_PX = (PAGE_W / 25.4) * 96;

/** Documento em folhas A4: a mesma divisão de páginas aparece na tela e no PDF. */
export function A4Document({ blocks, header, itemHeader }: { blocks: A4Block[]; header: ReactNode; itemHeader: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<number[][] | null>(null);
  const [zoom, setZoom] = useState(1);

  // Mede os blocos na primeira folha, depois que a fonte carrega, e só então divide.
  useEffect(() => {
    if (pages) return;
    let active = true;
    document.fonts.ready.then(() => {
      const content = root.current?.querySelector("[data-a4-content]");
      if (!active || !content) return;
      const mm = content.getBoundingClientRect().width / CONTENT_W;
      const height = (el: Element | null) => (el ? el.getBoundingClientRect().height / mm : 0);
      const sizes = [...content.querySelectorAll("[data-a4-block]")].map((el, i) => ({ height: height(el), item: blocks[i]?.item }));
      setPages(paginate(sizes, CONTENT_H, height(content.querySelector("[data-a4-item-header]"))));
    });
    return () => { active = false; };
  }, [pages, blocks]);

  // No celular a folha encolhe para caber na tela; a impressão ignora esse zoom.
  useEffect(() => {
    const fit = () => setZoom(Math.min(1, (document.documentElement.clientWidth - 24) / PAGE_W_PX));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  const sheets = pages ?? [blocks.map((_, i) => i)];
  return (
    <div ref={root} className="a4-doc" style={{ zoom }}>
      <style>{`
        @page { size: A4; margin: 0; }
        .a4-sheet { position: relative; width: ${PAGE_W}mm; height: ${PAGE_H}mm; margin: 0 auto 8mm; overflow: hidden; background: #fff; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
        @media print {
          .a4-doc { zoom: 1 !important; }
          .a4-sheet { margin: 0; box-shadow: none !important; break-inside: avoid; }
          .a4-sheet + .a4-sheet { break-before: page; }
        }
      `}</style>
      {sheets.map((indexes, p) => (
        <article key={p} data-testid="folha-a4" className="a4-sheet text-[13px] leading-relaxed text-[#000b1f] shadow-lg" style={pages ? undefined : { height: "auto", minHeight: `${PAGE_H}mm` }}>
          {/* <img> e não fundo em CSS: assim a arte sai no PDF mesmo sem a opção "gráficos de segundo plano". */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/folha-a4.png" alt="REC Producer" className="absolute left-0 top-0 max-w-none" style={{ width: `${PAGE_W}mm`, height: `${PAGE_H}mm` }} />
          <div className="absolute text-right" style={{ top: "16.5mm", right: `${SIDE}mm` }}>{header}</div>
          <div data-a4-content className="relative" style={{ margin: `0 ${SIDE}mm`, paddingTop: `${TOP}mm`, paddingBottom: pages ? 0 : `${BOTTOM}mm` }}>
            {indexes.map((i, n) => (
              <Fragment key={blocks[i].key}>
                {blocks[i].item && !blocks[indexes[n - 1]]?.item && <div data-a4-item-header className="flow-root">{itemHeader}</div>}
                <div data-a4-block className="flow-root">{blocks[i].node}</div>
              </Fragment>
            ))}
          </div>
          {sheets.length > 1 && <p className="absolute inset-x-0 text-center font-mono text-[10px] text-[#5b6472]" style={{ bottom: "9mm" }}>Página {p + 1} de {sheets.length}</p>}
        </article>
      ))}
    </div>
  );
}
