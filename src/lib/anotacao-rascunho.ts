// Rascunho das anotações guardado no navegador enquanto a pessoa digita:
// se salvar falhar ou a página fechar, o texto volta ao abrir de novo.

export type Campos = { titulo: string; curso: string; texto: string };
/** `novoId`: id que a anotação nova vai ter no banco (repetir o envio não duplica). */
export type Rascunho = Campos & { novoId?: string };

const PREFIXO = "rec:anotacao:";
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((f) => f());

export function lerRascunho(chave: string): Rascunho | null {
  try {
    const r = JSON.parse(localStorage.getItem(PREFIXO + chave) ?? "null") as Partial<Rascunho> | null;
    if (!r || typeof r.titulo !== "string" || typeof r.curso !== "string" || typeof r.texto !== "string") return null;
    return { titulo: r.titulo, curso: r.curso, texto: r.texto, novoId: typeof r.novoId === "string" ? r.novoId : undefined };
  } catch {
    return null;
  }
}

/** Devolve false se o navegador não deixou guardar. */
export function guardarRascunho(chave: string, r: Rascunho) {
  try {
    localStorage.setItem(PREFIXO + chave, JSON.stringify(r));
    avisar();
    return true;
  } catch {
    return false;
  }
}

export function apagarRascunho(chave: string) {
  try {
    localStorage.removeItem(PREFIXO + chave);
  } catch {}
  avisar();
}

/** Para useSyncExternalStore. */
export function ouvirRascunhos(f: () => void) {
  ouvintes.add(f);
  window.addEventListener("storage", f);
  return () => { ouvintes.delete(f); window.removeEventListener("storage", f); };
}
