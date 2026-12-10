import { formatBRL } from "@/lib/money";
import { cn } from "@/lib/utils";

export function Money({ cents, tone, className }: { cents: number; tone?: "auto" | "in" | "out"; className?: string }) {
  const color =
    tone === "in" ? "text-emerald-700 dark:text-emerald-400" :
    tone === "out" ? "text-accent-700 dark:text-accent-500" :
    tone === "auto" ? (cents < 0 ? "text-red-700 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400") : "";
  return <span className={cn("tabular-nums", color, className)}>{formatBRL(cents)}</span>;
}

export function Stat({ label, cents, tone, hint }: { label: string; cents: number; tone?: "auto" | "in" | "out"; hint?: string }) {
  return (
    <div className="rounded-2xl border border-zinc-200/80 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <p className="eyebrow">{label}</p>
      <p className="mt-2 text-2xl font-medium tracking-tight"><Money cents={cents} tone={tone} /></p>
      {hint && <p className="mt-0.5 text-xs text-zinc-500">{hint}</p>}
    </div>
  );
}
