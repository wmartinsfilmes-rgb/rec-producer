import "dotenv/config";
import http from "node:http";
import { createCipheriv, createHash, randomBytes } from "node:crypto";
import { expect, test } from "@playwright/test";
import pg from "pg";
import { loginAdmin } from "./helpers";

// Zernio SIMULADO: o servidor do sistema precisa subir com ZERNIO_API_URL=http://127.0.0.1:4011/api/v1
// e o teste rodar com E2E_ZERNIO=1.
test.skip(process.env.E2E_ZERNIO !== "1", "rode com E2E_ZERNIO=1 e o Zernio simulado");
test.describe.configure({ timeout: 120_000 });

const dbUrl = process.env.DATABASE_URL?.replace(/\?.*$/, "");
async function sql(q: string, params: unknown[] = []) {
  const c = new pg.Client({ connectionString: dbUrl });
  await c.connect();
  try { return await c.query(q, params); } finally { await c.end(); }
}
function cifrar(token: string) {
  const key = createHash("sha256").update(`instagram:${process.env.BETTER_AUTH_SECRET}`).digest();
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([c.update(token, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64")).join(".");
}

const CHAVE = "sk_teste_metricas_e2e_123";
const CHAVE_SEM_PLANO = "sk_teste_sem_analytics_123";

test("métricas do Instagram: mostra só o que o Zernio devolve, por período", async ({ page }) => {
  const pedidos: string[] = [];
  const server = http.createServer((req, res) => {
    const send = (s: number, b: unknown) => { res.writeHead(s, { "content-type": "application/json" }); res.end(JSON.stringify(b)); };
    const key = String(req.headers.authorization).replace("Bearer ", "");
    const url = new URL(req.url!, "http://x");
    const p = url.pathname.replace("/api/v1", "");
    pedidos.push(`${p}?${url.searchParams}`);
    if (key === CHAVE_SEM_PLANO) return send(402, { error: "Analytics add-on required", code: "analytics_addon_required" });
    if (key !== CHAVE) return send(401, { error: "invalid_credentials" });
    if (p === "/analytics/instagram/account-insights") {
      if (url.searchParams.get("metricType") === "time_series") return send(200, { metrics: { reach: { total: 30, values: [{ date: "2026-11-18", value: 1967 }, { date: "2026-11-19", value: 20 }] } } });
      if (url.searchParams.get("breakdown")) return send(200, { metrics: { reach: { breakdowns: [{ dimension: "REEL", value: 300 }, { dimension: "POST", value: 100 }] } } });
      const anterior = Date.parse(url.searchParams.get("toDate")!) < Date.now() - 2 * 86400_000;
      // o Instagram não devolveu cliques no link: o cartão não aparece
      return send(200, { metrics: { reach: { total: anterior ? 1000 : 1500 }, views: { total: 4000 }, likes: { total: 30 }, comments: { total: 10 } }, unavailableMetrics: [{ metric: "website_clicks", reason: "no_data" }] });
    }
    if (p === "/analytics/instagram/follower-history") return send(200, { metrics: { follower_count: { values: [{ date: "2026-12-14", value: 1200 }, { date: "2026-12-15", value: 1210 }] }, followers_gained: { total: 15 }, followers_lost: { total: 5 } } });
    if (p === "/analytics/instagram/demographics") return send(200, { demographics: { gender: [{ dimension: "F", value: 700 }, { dimension: "M", value: 300 }], age: [], country: [{ dimension: "BR", value: 990 }], city: [] } });
    if (p === "/analytics/instagram/online-followers") return send(200, { days: [] });
    if (p === "/analytics") return send(200, { posts: [{ _id: "x1", content: "Post campeão de alcance", publishedAt: new Date().toISOString(), platform: "instagram", mediaType: "video", mediaProductType: "REELS", platformPostUrl: "https://www.instagram.com/p/x1/", analytics: { reach: 900, likes: 40, comments: 5, shares: 3, saves: 2, views: 1800, profileViews: 0, igReelsAvgWatchTime: 12500, reelsSkipRate: 40 } }] });
    send(404, { error: "not_found" });
  });
  // ids novos a cada rodada: a tela guarda as respostas do Zernio por 15 minutos
  const m1 = `e2e_ig_m1_${Date.now()}`, m2 = `e2e_ig_m2_${Date.now()}`;
  await new Promise<void>((r) => server.listen(4011, "127.0.0.1", r));
  try {
    await sql(`DELETE FROM instagram_accounts`);
    await sql(`INSERT INTO instagram_accounts (id, "igUserId", username, "followersCount", fonte, "zernioAccountId", "tokenEnc", "tokenExpiresAt", "createdAt", "updatedAt")
      VALUES ($3, 'zernio:acc_m1', 'metricas.teste', 1210, 'zernio', 'acc_m1', $1, '2100-01-01', now(), now()),
             ($4, 'zernio:acc_m2', 'sem.plano', 50, 'zernio', 'acc_m2', $2, '2100-01-01', now() + interval '1 second', now())`, [cifrar(CHAVE), cifrar(CHAVE_SEM_PLANO), m1, m2]);

    await loginAdmin(page);
    await page.goto("/marketing/instagram");
    await page.getByRole("link", { name: "Métricas" }).click();
    await expect(page).toHaveURL(new RegExp(`/marketing/instagram/metricas\\?perfil=${m1}`));
    const painel = page.getByTestId("metricas");
    await expect(painel).toContainText("Contas alcançadas");
    await expect(painel).toContainText("1.500");
    await expect(painel).toContainText("↗ 50%");
    await expect(painel).not.toContainText("Cliques no link");
    await expect(painel).not.toContainText("Visitas ao perfil");
    await expect(painel).toContainText("5 deixaram de seguir · saldo +10");
    await expect(page.getByTestId("interacoes")).toContainText("Curtidas");
    await expect(page.getByTestId("formatos")).toContainText("Reels");
    await expect(painel).toContainText("Melhor dia: quarta-feira, 18 de novembro, com 1.967 contas alcançadas.");
    await expect(page.getByTestId("top-posts")).toContainText("Post campeão de alcance");
    // insights de cada post: só as colunas que o Zernio mandou
    const tabela = page.getByTestId("insights-posts");
    await expect(tabela).toContainText("Post campeão de alcance");
    await expect(tabela).toContainText("1.800");
    await expect(tabela).toContainText("5,6%");
    await expect(tabela).toContainText("12,5 s");
    await expect(tabela).toContainText("40%");
    await expect(tabela).not.toContainText("Visitas");
    await expect(page.getByTestId("genero")).toContainText("Mulheres");
    await expect(page.getByTestId("paises")).toContainText("Brasil");
    await expect(page.getByTestId("mapa-online")).toHaveCount(0);
    await expect(page.getByTestId("idade")).toHaveCount(0);

    // 7 dias: pede ao Zernio a janela de 7 dias
    await page.getByTestId("periodo").getByRole("link", { name: "7 dias" }).click();
    await expect(page).toHaveURL(/dias=7/);
    await expect(painel).toContainText("7 dias anteriores");
    const hoje = new Date().toISOString().slice(0, 10);
    const de7 = new Date(Date.now() - 6 * 86400_000).toISOString().slice(0, 10);
    expect(pedidos.some((q) => q.includes("account-insights") && q.includes(`fromDate=${de7}`) && q.includes(`toDate=${hoje}`))).toBe(true);

    // perfil sem o Analytics no plano do Zernio: avisa, sem números
    await page.goto(`/marketing/instagram/metricas?perfil=${m2}`);
    await expect(page.getByText(/não inclui as métricas \(Analytics\)/).first()).toBeVisible();
    await expect(page.getByTestId("indicador").filter({ hasText: "Contas alcançadas" })).toHaveCount(0);
  } finally {
    server.close();
    await sql(`DELETE FROM instagram_accounts WHERE id LIKE 'e2e_ig_m%'`);
  }
});
