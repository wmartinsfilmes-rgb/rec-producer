import Link from "next/link";

/** Abas do Método REC. Por enquanto, só Roteiros. */
export function MetodoTabs() {
  return (
    <nav aria-label="Método REC" className="mb-6 flex gap-1 border-b border-zinc-200 dark:border-zinc-800">
      <Link href="/marketing/metodo-rec" aria-current="page" className="-mb-px border-b-2 border-zinc-900 px-3 py-2 text-sm font-medium dark:border-zinc-100">Roteiros</Link>
    </nav>
  );
}
