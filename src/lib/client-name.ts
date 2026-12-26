/** Origem do registro que guarda só o nome escrito no orçamento. Ele nasce excluído, então não aparece em Clientes. */
export const QUOTE_ONLY_SOURCE = "Orçamento (sem cadastro)";

type Named = { name: string; tradeName: string | null };

const normalize = (s: string) => s.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();

/** Cliente que apareceria na folha igual ao que foi digitado (a folha usa maiúsculas; acentos contam). */
export function findClientByName<T extends Named>(clients: T[], typed: string): T | undefined {
  const n = normalize(typed);
  return n ? clients.find((c) => normalize(c.tradeName ?? c.name) === n) : undefined;
}
