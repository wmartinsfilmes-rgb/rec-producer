import Link from "next/link";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "roteiros", href: "/marketing/metodo-rec", label: "Roteiros" },
  { key: "perfis", href: "/marketing/metodo-rec/perfis", label: "Perfis" },
  { key: "radar", href: "/marketing/metodo-rec/radar", label: "Radar REC" },
  { key: "modelar", href: "/marketing/metodo-rec/modelar", label: "Modelar" },
  { key: "biopower", href: "/marketing/metodo-rec/biopower", label: "BioPower" },
] as const;

/** Abas do Método REC. */
export function MetodoTabs({ active }: { active: (typeof TABS)[number]["key"] }) {
  return (
    <nav aria-label="Método REC" className="mb-6 flex gap-1 border-b border-zinc-200 dark:border-zinc-800">
      {TABS.map((t) => (
        <Link key={t.key} href={t.href} aria-current={t.key === active ? "page" : undefined}
          className={cn("-mb-px border-b-2 px-3 py-2 text-sm font-medium", t.key === active ? "border-zinc-900 dark:border-zinc-100" : "border-transparent text-zinc-500 hover:text-zinc-800")}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
