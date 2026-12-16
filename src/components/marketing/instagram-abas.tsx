import Link from "next/link";
import { BarChart3, LayoutGrid } from "lucide-react";
import { cn } from "@/lib/utils";

/** Abas do Instagram: perfil e pauta, e as métricas. */
export function InstagramAbas({ ativa, perfil }: { ativa: "metricas" | "pauta"; perfil?: string | null }) {
  const q = perfil ? `?perfil=${perfil}` : "";
  const abas = [
    { id: "pauta", href: `/marketing/instagram${q}`, label: "Perfil e pauta", Icon: LayoutGrid },
    { id: "metricas", href: `/marketing/instagram/metricas${q}`, label: "Métricas", Icon: BarChart3 },
  ] as const;
  return (
    <nav className="mb-6 flex gap-1 border-b border-zinc-200 dark:border-zinc-800" aria-label="Abas do Instagram">
      {abas.map(({ id, href, label, Icon }) => (
        <Link
          key={id}
          href={href}
          aria-current={ativa === id ? "page" : undefined}
          className={cn(
            "-mb-px inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm",
            ativa === id ? "border-ink-900 font-medium text-ink-900 dark:border-white dark:text-white" : "border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200",
          )}
        >
          <Icon className="size-4" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
