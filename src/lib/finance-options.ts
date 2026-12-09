import { db } from "./db";

export async function entryFormOptions() {
  const [clients, accounts, categories] = await Promise.all([
    db.client.findMany({ where: { deletedAt: null }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.financialAccount.findMany({ where: { deletedAt: null, active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.financialCategory.findMany({ where: { deletedAt: null, active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, type: true } }),
  ]);
  return { clients, accounts, categories };
}
