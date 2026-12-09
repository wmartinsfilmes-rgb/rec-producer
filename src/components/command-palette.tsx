"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { NavGroup } from "@/lib/nav";
import { cn } from "@/lib/utils";

const normalize = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function CommandPalette({ onClose, nav }: { onClose: () => void; nav: NavGroup[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);

  const items = useMemo(() => {
    const all = nav.flatMap((g) => g.items.map((i) => ({ ...i, group: g.label })));
    const n = normalize(q);
    if (!n) return all;
    // Primeiro o que bate no nome da tela, depois o que bate só no grupo.
    const byLabel = all.filter((i) => normalize(i.label).includes(n));
    const byGroup = all.filter((i) => !byLabel.includes(i) && normalize(i.group ?? "").includes(n));
    return [...byLabel, ...byGroup];
  }, [nav, q]);

  const go = (href: string) => {
    onClose();
    router.push(href);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[15vh]" role="dialog" aria-modal="true" aria-label="Busca rápida">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-lg overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-2 border-b border-zinc-200 px-3 dark:border-zinc-800">
          <Search className="size-4 text-zinc-400" />
          <input
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "ArrowDown") setIdx((i) => Math.min(i + 1, items.length - 1));
              if (e.key === "ArrowUp") setIdx((i) => Math.max(i - 1, 0));
              if (e.key === "Enter" && items[idx]) go(items[idx].href);
            }}
            placeholder="Digite o nome de uma tela…"
            className="h-12 flex-1 bg-transparent text-sm outline-none"
          />
        </div>
        <ul className="max-h-80 overflow-y-auto p-2">
          {items.length === 0 && <li className="px-3 py-6 text-center text-sm text-zinc-500">Nada encontrado.</li>}
          {items.map((item, i) => (
            <li key={item.href}>
              <button
                onMouseEnter={() => setIdx(i)}
                onClick={() => go(item.href)}
                className={cn("flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm", i === idx && "bg-zinc-100 dark:bg-zinc-800")}
              >
                <span>{item.label}</span>
                {item.group && <span className="text-xs text-zinc-400">{item.group}</span>}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
