import Image from "next/image";

/** Página pública simples (privacidade e termos), exigida pelo Google para a conexão com a Agenda. */
export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl px-6 py-12 text-sm leading-6 text-zinc-700 dark:text-zinc-300">
      <Image src="/brand/logo-horizontal.png" alt="REC Producer" width={160} height={40} className="mb-8 h-10 w-auto" />
      <h1 className="mb-6 text-2xl font-medium text-zinc-900 dark:text-zinc-100">{title}</h1>
      <div className="space-y-4 [&_h2]:mt-6 [&_h2]:font-medium [&_h2]:text-zinc-900 dark:[&_h2]:text-zinc-100">{children}</div>
      <p className="mt-10 text-xs text-zinc-500">REC Producer · Arapongas/PR · Atualizado em 12/12/2026</p>
    </main>
  );
}
