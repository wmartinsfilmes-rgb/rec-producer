// Depois de cada publicação, uma aba aberta antes dela ainda tem os botões da versão anterior.
// Ao clicar, o servidor responde "Server Action não encontrada" (ou um pedaço de JS some):
// a saída é recarregar a página uma vez para pegar a versão nova.

const KEY = "rec:recarregou-versao";

export function isStaleVersionError(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const { name = "", message = "" } = error as { name?: string; message?: string };
  return (
    name === "UnrecognizedActionError" ||
    name === "ChunkLoadError" ||
    /Server Action .* was not found on the server|Failed to find Server Action|Loading chunk .* failed|Failed to fetch dynamically imported module|Importing a module script failed/i.test(message)
  );
}

/** Recarrega uma vez; devolve false se já recarregou há pouco (evita ficar em ciclo). */
export function reloadOnceForNewVersion() {
  try {
    const last = Number(sessionStorage.getItem(KEY) ?? 0);
    if (Date.now() - last < 30_000) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    // sem sessionStorage: recarrega mesmo assim
  }
  window.location.reload();
  return true;
}
