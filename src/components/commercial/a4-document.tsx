"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { paginate } from "@/lib/a4";
import { lexend } from "./a4-style";

export type A4Block = { key: string; node: ReactNode };

// Medidas da folha em mm. A arte (public/brand/folha-a4.png) já traz a logomarca e os cantos.
const PAGE_W = 210;
const PAGE_H = 297;
const LEFT = 34.3;
const CONTENT_W = 140;
const TOP = 49.6;
const BOTTOM = 22;
const CONTENT_H = PAGE_H - TOP - BOTTOM;
const PAGE_W_PX = (PAGE_W / 25.4) * 96;

/** Encolhe a folha para caber na coluna ou no celular; a impressão ignora o zoom. */
export function A4Fit({ children }: { children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const el = outer.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setZoom(Math.min(1, el.clientWidth / PAGE_W_PX)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={outer} className="overflow-hidden print:overflow-visible">
      <div className="print:[zoom:1]!" style={{ zoom }}>{children}</div>
    </div>
  );
}

/** Uma folha com a arte da REC. `fixed` prende a altura em A4; sem ele a folha cresce com o texto. */
export function A4Sheet({ children, fixed, footer }: { children: ReactNode; fixed?: boolean; footer?: ReactNode }) {
  return (
    <article
      data-testid="folha-a4"
      className={`${lexend.className} relative mx-auto mb-[8mm] overflow-hidden bg-white text-black shadow-lg [color-scheme:light] [print-color-adjust:exact] last:mb-0 print:mb-0 print:break-inside-avoid print:shadow-none print:[&+&]:break-before-page`}
      style={{ width: `${PAGE_W}mm`, ...(fixed ? { height: `${PAGE_H}mm` } : { minHeight: `${PAGE_H}mm` }) }}
    >
      {/* <img> e não fundo em CSS: assim a arte sai no PDF mesmo sem a opção "gráficos de segundo plano". */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/folha-a4.png" alt="REC Producer" className="absolute left-0 top-0 max-w-none" style={{ width: `${PAGE_W}mm`, height: `${PAGE_H}mm` }} />
      <div data-a4-content className="relative" style={{ marginLeft: `${LEFT}mm`, width: `${CONTENT_W}mm`, paddingTop: `${TOP}mm`, paddingBottom: fixed ? 0 : `${BOTTOM}mm` }}>
        {children}
      </div>
      {footer}
    </article>
  );
}

/** Documento em folhas A4: a mesma divisão de páginas aparece na tela e no PDF. */
export function A4Document({ blocks }: { blocks: A4Block[] }) {
  const root = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<number[][] | null>(null);

  // Mede os blocos em uma folha só, depois que a fonte carrega, e então divide.
  useEffect(() => {
    if (pages) return;
    let active = true;
    document.fonts.ready.then(() => {
      const content = root.current?.querySelector("[data-a4-content]");
      if (!active || !content) return;
      const mm = content.getBoundingClientRect().width / CONTENT_W;
      setPages(paginate([...content.querySelectorAll("[data-a4-block]")].map((el) => el.getBoundingClientRect().height / mm), CONTENT_H));
    });
    return () => { active = false; };
  }, [pages]);

  const sheets = pages ?? [blocks.map((_, i) => i)];
  return (
    <div ref={root}>
      <A4Fit>
        {sheets.map((indexes, p) => (
          <A4Sheet key={p} fixed={!!pages} footer={sheets.length > 1 && <p className="absolute inset-x-0 bottom-[9mm] text-center text-[8pt] text-[#4a5362]">Página {p + 1} de {sheets.length}</p>}>
            {indexes.map((i) => blocks[i] && <div key={blocks[i].key} data-a4-block className="flow-root">{blocks[i].node}</div>)}
          </A4Sheet>
        ))}
      </A4Fit>
    </div>
  );
}
