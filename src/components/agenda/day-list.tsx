import Link from "next/link";
import { EVENT_KIND_CHIP, EVENT_KIND_LABELS, timeBR } from "@/lib/agenda";
import { cn } from "@/lib/utils";

export type DayItem = {
  id: string; href: string; title: string; kind: keyof typeof EVENT_KIND_LABELS | "POST";
  startsAt: Date; endsAt: Date | null; allDay: boolean; location: string | null; client: string | null;
};

/** Lista de compromissos de um dia (Agenda e Dashboard). */
export function DayList({ items, empty }: { items: DayItem[]; empty: string }) {
  if (!items.length) return <p className="text-sm text-zinc-500">{empty}</p>;
  return (
    <ul className="space-y-2">
      {items.map((e) => (
        <li key={e.id}>
          <Link href={e.href} className="flex gap-3 rounded-xl border border-zinc-200/80 p-3 transition-colors hover:border-brand-500 dark:border-zinc-800">
            <div className="w-14 shrink-0 font-mono text-xs leading-5 text-zinc-500">
              {e.allDay ? "dia todo" : <>{timeBR(e.startsAt)}{e.endsAt && <><br />{timeBR(e.endsAt)}</>}</>}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{e.title}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
                <span className={cn("rounded px-1.5 py-0.5", e.kind === "POST" ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900" : EVENT_KIND_CHIP[e.kind])}>
                  {e.kind === "POST" ? "Postagem" : EVENT_KIND_LABELS[e.kind]}
                </span>
                {e.client && <span>{e.client}</span>}
                {e.location && <span>· {e.location}</span>}
              </p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
