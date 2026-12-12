// Ponto de entrada do sistema no Cloudflare Workers: o servidor do OpenNext (.open-next/worker.js, gerado no
// build) + o cron do Radar REC, que a cada 15 minutos pede ao próprio sistema para consultar os temas (hashtags).
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore: gerado pelo "opennextjs-cloudflare build"
import openNext from "../.open-next/worker.js";
import { radarCronToken } from "../src/lib/radar-cron";

type Env = { BETTER_AUTH_SECRET?: string; BETTER_AUTH_URL?: string; WORKER_SELF_REFERENCE?: { fetch: typeof fetch } };
type Ctx = { waitUntil(p: Promise<unknown>): void };

async function radar(env: Env) {
  if (!env.BETTER_AUTH_SECRET || !env.WORKER_SELF_REFERENCE) return;
  const base = (env.BETTER_AUTH_URL || "https://app.recproducer.com.br").replace(/\/+$/, "");
  const headers = { "x-radar-cron": await radarCronToken(env.BETTER_AUTH_SECRET) };
  const lista = await env.WORKER_SELF_REFERENCE.fetch(`${base}/api/radar/atualizar`, { headers });
  if (!lista.ok) return;
  const { temas = [] } = (await lista.json()) as { temas?: string[] };
  for (const id of temas.slice(0, 40)) {
    await env.WORKER_SELF_REFERENCE.fetch(`${base}/api/radar/atualizar?fonte=${encodeURIComponent(id)}`, { headers }).catch(() => null);
  }
}

const worker = {
  fetch: (openNext as { fetch: (req: Request, env: unknown, ctx: unknown) => Promise<Response> }).fetch,
  async scheduled(_event: unknown, env: Env, ctx: Ctx) {
    ctx.waitUntil(radar(env));
  },
};

export default worker;
