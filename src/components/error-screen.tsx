"use client";

import { useEffect } from "react";
import { isStaleVersionError, reloadOnceForNewVersion } from "@/lib/stale-version";

export function ErrorScreen({ error, reset }: { error: Error & { digest?: string }; reset?: () => void }) {
  const stale = isStaleVersionError(error);

  useEffect(() => {
    if (!stale || !reloadOnceForNewVersion()) console.error(error);
  }, [error, stale]);

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-3 p-6 text-center">
      {stale ? (
        <>
          <h1 className="text-lg font-medium">O sistema acabou de ser atualizado</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Recarregando a página… Depois, é só fazer de novo o que você estava fazendo.
          </p>
        </>
      ) : (
        <>
          <h1 className="text-lg font-medium">Algo deu errado nesta tela</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">Tente de novo. Se continuar, recarregue a página.</p>
        </>
      )}
      <div className="mt-2 flex gap-2">
        {!stale && reset && (
          <button type="button" onClick={() => reset()} className="h-9 rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900">
            Tentar de novo
          </button>
        )}
        <button type="button" onClick={() => window.location.reload()} className="h-9 rounded-lg bg-accent-500 px-4 text-sm font-medium text-white hover:bg-accent-600">
          Recarregar a página
        </button>
      </div>
    </div>
  );
}
