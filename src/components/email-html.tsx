"use client";

import { useMemo, useState } from "react";
import { ImageIcon } from "lucide-react";

/**
 * Mostra o e-mail com o visual original, isolado num iframe com sandbox: sem scripts, sem acesso
 * ao sistema nem aos cookies. Imagens de fora (que também servem para rastrear quem abriu)
 * ficam bloqueadas até a pessoa clicar em "Mostrar imagens", como nos programas de e-mail.
 */
export function EmailHtml({ html }: { html: string }) {
  const [showImages, setShowImages] = useState(false);
  const hasRemote = useMemo(() => /(src\s*=\s*["']?\s*https?:|url\(\s*["']?\s*https?:|background\s*=\s*["']?\s*https?:)/i.test(html), [html]);
  const remote = showImages ? " https: http:" : "";
  const srcDoc = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:${remote}; style-src 'unsafe-inline'${remote}; font-src data:${remote}; form-action 'none'"><base target="_blank"><style>html,body{margin:0;background:#fff;color:#111;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;font-size:14px}body{padding:12px}img{max-width:100%;height:auto}table{max-width:100%}</style></head><body>${html}</body></html>`;
  return (
    <div className="space-y-2">
      {hasRemote && !showImages && (
        <div className="flex flex-wrap items-center gap-3 rounded-md bg-zinc-100 px-3 py-2 text-sm text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
          <span>As imagens deste e-mail estão ocultas.</span>
          <button type="button" onClick={() => setShowImages(true)} className="inline-flex items-center gap-1.5 font-medium text-brand-600 hover:underline">
            <ImageIcon className="size-4" />Mostrar imagens
          </button>
        </div>
      )}
      <iframe
        key={showImages ? "com-imagens" : "sem-imagens"}
        title="Conteúdo do e-mail"
        data-testid="corpo-email-html"
        sandbox="allow-popups allow-popups-to-escape-sandbox"
        referrerPolicy="no-referrer"
        srcDoc={srcDoc}
        className="h-[70vh] w-full rounded-md border border-zinc-200 bg-white dark:border-zinc-800"
      />
    </div>
  );
}
