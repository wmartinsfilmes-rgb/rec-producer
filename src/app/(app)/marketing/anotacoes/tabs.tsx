import Link from "next/link";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "anotacoes", href: "/marketing/anotacoes", label: "Anotações" },
  { key: "perfis", href: "/marketing/anotacoes/perfis", label: "Novos perfis" },
] as const;

/** Abas da tela Anotações. */
export function AnotacoesTabs({ active }: { active: (typeof TABS)[number]["key"] }) {
  return (
    <nav aria-label="Anotações e perfis" className="mb-6 flex gap-1 border-b border-zinc-200 dark:border-zinc-800">
      {TABS.map((t) => (
        <Link key={t.key} href={t.href} aria-current={t.key === active ? "page" : undefined}
          className={cn("-mb-px border-b-2 px-3 py-2 text-sm font-medium", t.key === active ? "border-zinc-900 dark:border-zinc-100" : "border-transparent text-zinc-500 hover:text-zinc-800")}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
