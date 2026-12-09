import Link from "next/link";

/** Rodapé de listagem com total e links de página que preservam os filtros. */
export function Pagination({ total, page, perPage, params }: { total: number; page: number; perPage: number; params: Record<string, string | undefined> }) {
  const pages = Math.max(1, Math.ceil(total / perPage));
  const href = (p: number) => {
    const u = new URLSearchParams(Object.entries({ ...params, pagina: String(p) }).filter(([, v]) => v) as [string, string][]);
    return `?${u}`;
  };
  return (
    <div className="flex items-center justify-between border-t border-zinc-200 p-3 text-sm text-zinc-500 dark:border-zinc-800">
      <span>{total} registro(s){pages > 1 && ` · página ${page} de ${pages}`}</span>
      <div className="flex gap-3">
        {page > 1 && <Link href={href(page - 1)} className="hover:underline">Anterior</Link>}
        {page < pages && <Link href={href(page + 1)} className="hover:underline">Próxima</Link>}
      </div>
    </div>
  );
}
