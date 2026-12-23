type Named = { name: string; tradeName: string | null };

const normalize = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/\s+/g, " ").trim().toLowerCase();

/** Cliente com esse nome ou nome fantasia, sem diferenciar maiúsculas, acentos e espaços. */
export function findClientByName<T extends Named>(clients: T[], typed: string): T | undefined {
  const n = normalize(typed);
  if (!n) return undefined;
  return clients.find((c) => c.tradeName && normalize(c.tradeName) === n) ?? clients.find((c) => normalize(c.name) === n);
}
