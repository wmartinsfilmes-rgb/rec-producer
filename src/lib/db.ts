import { getCloudflareContext } from "@opennextjs/cloudflare";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "@/generated/prisma/client";

function createClient(workers: boolean) {
  if (!workers) return new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  // No Workers uma conexão não pode passar de um pedido para outro, então cada pedido tem o seu pool.
  // Dentro do pedido as consultas reaproveitam as mesmas conexões (abrir conexão com o banco é a parte cara).
  const pool = new Pool({ connectionString: workersConnectionString(), max: 3, idleTimeoutMillis: 5_000 });
  pool.on("error", () => {}); // conexão de um pedido já encerrado: ignorada, o próximo pedido abre outra
  return new PrismaClient({ adapter: new PrismaPg(pool) });
}

// Com o Hyperdrive ligado (binding HYPERDRIVE), a conexão já fica aberta perto do banco: bem mais rápido.
// Sem ele, usa o DATABASE_URL direto.
function workersConnectionString() {
  try {
    const hd = (getCloudflareContext().env as { HYPERDRIVE?: { connectionString: string } }).HYPERDRIVE;
    if (hd?.connectionString) return hd.connectionString;
  } catch {}
  return process.env.DATABASE_URL;
}

const isWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

// ---- Node (Mac, testes, scripts): um cliente só, reaproveitado.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
function nodeClient() {
  if (!globalForPrisma.prisma) globalForPrisma.prisma = createClient(false);
  return globalForPrisma.prisma;
}

// ---- Cloudflare Workers: um cliente por pedido, guardado junto do contexto do pedido.
const perRequest = new WeakMap<object, PrismaClient>();
function workersClient() {
  let key: object | undefined;
  try {
    key = getCloudflareContext().ctx as object;
  } catch {
    key = undefined;
  }
  if (!key) return createClient(true);
  let client = perRequest.get(key);
  if (!client) {
    client = createClient(true);
    perRequest.set(key, client);
  }
  return client;
}

function current(): PrismaClient {
  return isWorkers ? workersClient() : nodeClient();
}

/** Acesso ao banco. No Workers cada pedido recebe a sua própria conexão. */
export const db = new Proxy({} as PrismaClient, {
  get(_t, prop) {
    const client = current();
    const value = Reflect.get(client, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
