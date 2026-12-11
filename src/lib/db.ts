import { getCloudflareContext } from "@opennextjs/cloudflare";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

function createClient(workers: boolean) {
  // No Workers uma conexão não pode passar de um pedido para outro: maxUses 1 e um cliente por pedido.
  const adapter = new PrismaPg(workers ? { connectionString: process.env.DATABASE_URL, maxUses: 1 } : { connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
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
