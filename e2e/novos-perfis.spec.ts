import "dotenv/config";
import http from "node:http";
import { expect, test } from "@playwright/test";
import pg from "pg";
import { loginAdmin } from "./helpers";

// Zernio SIMULADO, como em zernio-perfis.spec.ts: servidor com ZERNIO_API_URL=http://127.0.0.1:4011/api/v1 e E2E_ZERNIO=1.
test.skip(process.env.E2E_ZERNIO !== "1", "rode com E2E_ZERNIO=1 e o Zernio simulado");
test.describe.configure({ timeout: 120_000 });
test.use({ actionTimeout: 10_000 });

async function sql(q: string, params: unknown[] = []) {
  const c = new pg.Client({ connectionString: process.env.DATABASE_URL?.replace(/\?.*$/, "") });
  await c.connect();
  try { return await c.query(q, params); } finally { await c.end(); }
}
const PERFIL = "e2e.viral";
const PRIVADO = "e2e.privado";
const link = (c: string) => `https://www.instagram.com/reel/${c}/`;

async function limpar() {
  await sql(`DELETE FROM radar_items WHERE author IN ($1, $2) OR permalink LIKE '%/E2Enp%'`, [PERFIL, PRIVADO]);
  await sql(`DELETE FROM radar_sources WHERE value IN ($1, $2)`, [PERFIL, PRIVADO]);
}
test.beforeEach(limpar);
test.afterAll(limpar);

test("novos perfis: cadastra, abre o perfil, vê os vídeos e modela", async ({ page }) => {
  const quando = new Date(Date.now() - 86400_000).toISOString();
  const midia = (id: string, mediaType: string, likeCount: number) => ({ id: `e2e_${id}`, permalink: link(`E2Enp${id}`), caption: `Legenda ${id}`, mediaType, likeCount, commentsCount: 0, timestamp: quando });
  const server = http.createServer((req, res) => {
    const send = (status: number, body: unknown) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
    const url = new URL(req.url!, "http://x");
    if (url.pathname === "/api/v1/accounts") return send(200, { accounts: [{ _id: "acc_np", platform: "instagram", username: "loja.np", platformUserId: "ig_np1", isActive: true, followersCount: 10, metadata: { loginMethod: "facebook_login" } }] });
    if (url.pathname.endsWith("/posts")) return send(200, { posts: [] });
    if (url.pathname.endsWith("/instagram/business-discovery")) {
      if (url.searchParams.get("username") !== PERFIL) return send(404, { error: "user not found" });
      return send(200, { profile: { username: PERFIL }, media: [midia("fraco", "VIDEO", 100), midia("forte", "VIDEO", 900), midia("album", "CAROUSEL_ALBUM", 500), midia("foto", "IMAGE", 9999)] });
    }
    send(404, { error: "not_found" });
  });
  await new Promise<void>((r) => server.listen(4011, "127.0.0.1", r));
  try {
    await loginAdmin(page);
    await sql(`DELETE FROM instagram_accounts`);
    await page.goto("/marketing/instagram/perfis");
    await page.getByLabel("Cliente").fill("e2e novos perfis");
    await page.getByLabel("Chave de API do Zernio").fill("sk_teste_np_0123456789");
    await page.getByRole("button", { name: "Cadastrar perfil" }).click();
    await expect(page.getByText("Perfil @loja.np cadastrado.")).toBeVisible();

    await page.goto("/marketing/anotacoes");
    const abas = page.getByRole("navigation", { name: "Anotações e perfis" });
    await expect(abas.getByRole("link")).toHaveText(["Anotações", "Novos perfis"]);
    await abas.getByRole("link", { name: "Novos perfis" }).click();
    await expect(page).toHaveURL("/marketing/anotacoes/perfis");

    // Perfil que a Meta não mostra: entra na lista com o motivo.
    await page.getByLabel("Perfil do Instagram").fill(`@${PRIVADO}`);
    await page.getByRole("button", { name: "Adicionar perfil" }).click();
    const lista = page.getByRole("list", { name: "Perfis para modelar" });
    await expect(lista.getByRole("listitem").filter({ hasText: PRIVADO })).toContainText(`A Meta não mostrou @${PRIVADO}`);

    await page.getByLabel("Perfil do Instagram").fill(`https://www.instagram.com/${PERFIL}/`);
    await page.getByLabel("Observação (opcional)").fill("Médico que viralizou");
    await page.getByRole("button", { name: "Adicionar perfil" }).click();
    const cartao = lista.getByRole("listitem").filter({ hasText: PERFIL });
    await expect(cartao).toContainText("2 vídeos");
    await expect(cartao).toContainText("Médico que viralizou");
    if (process.env.E2E_PRINTS) await page.screenshot({ path: `${process.env.E2E_PRINTS}/1-novos-perfis.png` });

    // Dentro do perfil: só vídeos, do mais engajado para o menos.
    await cartao.getByRole("link").click();
    await expect(page.getByRole("heading", { name: `@${PERFIL}` })).toBeVisible();
    const videos = page.getByRole("list", { name: "Vídeos" }).getByRole("listitem");
    await expect(videos).toHaveCount(2);
    await expect(videos.nth(0)).toContainText("Legenda forte");
    await expect(videos.nth(1)).toContainText("Legenda fraco");

    // Vídeo antigo pelo link: recusa o que não serve, aceita, e não repete.
    const campo = page.getByLabel("Adicionar um vídeo pelo link");
    const adicionar = page.getByRole("button", { name: "Adicionar vídeo" });
    await campo.fill("https://www.instagram.com/outro.perfil/reel/E2EnpX/");
    await adicionar.click();
    await expect(page.getByText("Este link é de @outro.perfil")).toBeVisible();
    await campo.fill(`${link("E2Enpantigo")}?igsh=x`);
    await adicionar.click();
    await expect(page.getByText("Vídeo adicionado.")).toBeVisible();
    await expect(videos).toHaveCount(3);
    await campo.fill(link("E2Enpantigo"));
    await adicionar.click();
    await expect(page.getByText("Este vídeo já está na lista.")).toBeVisible();
    if (process.env.E2E_PRINTS) await page.screenshot({ path: `${process.env.E2E_PRINTS}/2-dentro-do-perfil.png`, fullPage: true });

    // Remover e adicionar de novo reaproveita o mesmo registro.
    page.on("dialog", (d) => d.accept());
    const antigo = videos.filter({ hasText: "Adicionado pelo link" });
    await antigo.getByRole("button", { name: "Remover" }).click();
    await expect(videos).toHaveCount(2);
    await campo.fill(link("E2Enpantigo"));
    await adicionar.click();
    await expect(videos).toHaveCount(3);
    expect((await sql(`SELECT 1 FROM radar_items WHERE permalink = $1`, [link("E2Enpantigo")])).rowCount).toBe(1);

    await page.getByRole("button", { name: "Atualizar agora" }).click();
    await expect(page.getByText("Atualizado. Nada novo por enquanto.")).toBeVisible();

    await videos.nth(0).getByRole("link", { name: "Modelar roteiro" }).click();
    await expect(page).toHaveURL(/\/marketing\/metodo-rec\/roteiros\/novo\?radar=/);
    await expect(page.getByLabel("Link do Instagram")).toHaveValue(link("E2Enpforte"));

    // Tirar o perfil: some da lista, os vídeos continuam guardados.
    await page.goto("/marketing/anotacoes/perfis");
    await cartao.getByRole("button", { name: "Tirar" }).click();
    await expect(cartao).toHaveCount(0);
    expect((await sql(`SELECT 1 FROM radar_items WHERE author = $1 AND "deletedAt" IS NULL`, [PERFIL])).rowCount).toBe(4);
  } finally {
    await new Promise((r) => server.close(r));
  }
});
