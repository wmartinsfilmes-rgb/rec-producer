import { db } from "./db";

export const entryInclude = {
  account: { select: { id: true, name: true } },
  category: { select: { id: true, name: true } },
  client: { select: { id: true, name: true } },
  parent: { select: { id: true, description: true } },
  sale: { select: { paymentMethod: true } },
} as const;

export function parseYear(s: string) {
  const y = Number(s);
  return Number.isInteger(y) && y >= 2000 && y <= 2100 ? y : null;
}

export async function yearsWithEntries() {
  const rows = await db.financialEntry.findMany({ where: { deletedAt: null }, distinct: ["competenceYear"], select: { competenceYear: true }, orderBy: { competenceYear: "asc" } });
  return rows.map((r) => r.competenceYear);
}
