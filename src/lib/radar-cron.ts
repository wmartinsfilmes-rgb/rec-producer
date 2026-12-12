/** Senha do pedido interno da busca automática (cron do Cloudflare → /api/radar/atualizar). Sai do BETTER_AUTH_SECRET. */
export async function radarCronToken(secret: string) {
  const data = new TextEncoder().encode(`${secret}:radar-cron`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
