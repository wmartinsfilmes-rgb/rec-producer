import "dotenv/config";
import http from "node:http";
import { expect, test } from "@playwright/test";
import pg from "pg";
import { loginAdmin } from "./helpers";

test.describe.configure({ timeout: 90_000 });
// mês inteiro na tela: se a página rola no meio do arraste, o navegador não começa a arrastar
test.use({ viewport: { width: 1440, height: 1200 } });

const dbUrl = process.env.DATABASE_URL?.replace(/\?.*$/, "");
async function sql(q: string, params: unknown[] = []) {
  const c = new pg.Client({ connectionString: dbUrl });
  await c.connect();
  try { return await c.query(q, params); } finally { await c.end(); }
}
const agora = new Date();
const dia10 = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() + 1, 11, 1, 30)); // dia 10 do mês que vem, 22h30 em Brasília
const mes = dia10.toISOString().slice(0, 7);
const dataDe = async (id: string) => new Date((await sql(`SELECT "scheduledAt" FROM social_posts WHERE id = $1`, [id])).rows[0].scheduledAt).toISOString();
const limpar = async () => {
  await sql(`DELETE FROM social_posts WHERE id LIKE 'e2e_ar_%'`);
  await sql(`DELETE FROM instagram_accounts WHERE id = 'e2e_ar_conta'`);
  await sql(`DELETE FROM clients WHERE id = 'e2e_ar_cli'`);
};
test.beforeEach(limpar);
test.afterEach(limpar);

test("calendário: arrastar o post muda o dia e mantém o horário; dá para desfazer; publicado não arrasta", async ({ page }) => {
  await sql(
    `INSERT INTO social_posts (id, title, format, status, "scheduledAt", "createdAt", "updatedAt") VALUES
      ('e2e_ar_1', 'Post que muda', 'REELS', 'AGENDADO', $1, now(), now()),
      ('e2e_ar_2', 'Post no ar', 'FOTO', 'PUBLICADO', $1, now(), now())`,
    [dia10],
  );
  await loginAdmin(page);
  await page.goto(`/marketing/calendario?mes=${mes}`);
  const dia = (d: string) => page.locator(`[data-day="${mes}-${d}"]`);
  const post = page.getByRole("link", { name: /Post que muda/ });
  await expect(dia("10").getByRole("link", { name: /Post no ar/ })).toHaveAttribute("draggable", "false");

  await post.dragTo(dia("20"));
  await expect(page.getByText('"Post que muda" foi para 20/')).toBeVisible();
  await expect(dia("20").getByRole("link", { name: /22:30.*Post que muda/ })).toBeVisible();
  await expect(dia("10").getByRole("link", { name: /Post que muda/ })).toHaveCount(0);
  expect(await dataDe("e2e_ar_1")).toBe(`${mes}-21T01:30:00.000Z`);

  await page.getByRole("button", { name: "Desfazer" }).click();
  await expect(dia("10").getByRole("link", { name: /Post que muda/ })).toBeVisible();
  expect(await dataDe("e2e_ar_1")).toBe(dia10.toISOString());

  // clicar continua abrindo o post
  await post.click();
  await expect(page).toHaveURL(/\/marketing\/instagram\/e2e_ar_1/);
});

// Zernio SIMULADO, como em zernio-perfis.spec.ts: servidor com ZERNIO_API_URL=http://127.0.0.1:4011/api/v1 e E2E_ZERNIO=1.
test("calendário: post agendado no Instagram muda também no Zernio; se o Zernio recusa, nada muda", async ({ page }) => {
  test.skip(process.env.E2E_ZERNIO !== "1", "rode com E2E_ZERNIO=1 e o Zernio simulado");
  const pedidos: { method: string; path: string; body: Record<string, unknown> }[] = [];
  let recusar = false;
  const server = http.createServer(async (req, res) => {
    let raw = "";
    for await (const c of req) raw += c;
    const send = (status: number, body: unknown) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
    if (req.url === "/api/v1/accounts?platform=instagram") return send(200, { accounts: [{ _id: "acc_ar", platform: "instagram", username: "loja.arrasta", platformUserId: "ig_ar_1" }] });
    if (req.url !== "/api/v1/posts/zp_ar") return send(200, {});
    const body = raw ? JSON.parse(raw) : {};
    pedidos.push({ method: req.method!, path: req.url!, body });
    if (recusar) return send(400, { error: "post cannot be edited" });
    send(200, { message: "ok", post: { _id: "zp_ar", status: "scheduled", scheduledFor: body.scheduledFor } });
  });
  await new Promise<void>((r) => server.listen(4011, "127.0.0.1", r));
  try {
    await sql(`INSERT INTO clients (id, name, active, "createdAt", "updatedAt") VALUES ('e2e_ar_cli', 'Loja Arrasta', true, now(), now())`);
    await loginAdmin(page);
    // cadastra pela tela para a chave ficar cifrada de verdade
    await page.goto("/marketing/instagram/perfis");
    await page.getByLabel("Cliente").fill("Loja Arrasta");
    await page.getByLabel("Chave de API do Zernio").fill("sk_teste_arrasta_0123456789");
    await page.getByRole("button", { name: "Cadastrar perfil" }).click();
    await expect(page.getByText("Perfil @loja.arrasta cadastrado.")).toBeVisible();
    await sql(`UPDATE instagram_accounts SET id = 'e2e_ar_conta' WHERE "igUserId" = 'ig_ar_1'`);
    await sql(`INSERT INTO social_posts (id, title, format, status, "scheduledAt", caption, "clientId", "zernioPostId", "zernioStatus", "createdAt", "updatedAt") VALUES ('e2e_ar_3', 'Já no Zernio', 'FOTO', 'AGENDADO', $1, 'Legenda', 'e2e_ar_cli', 'zp_ar', 'scheduled', now(), now())`, [dia10]);
    await sql(`INSERT INTO post_media (id, "postId", kind, "fileName", "mimeType", size, "storageKey", position, "createdAt") VALUES ('e2e_ar_m', 'e2e_ar_3', 'IMAGEM', 'foto.jpg', 'image/jpeg', 10, 'e2earm.jpg', 0, now())`);

    await page.goto(`/marketing/calendario?mes=${mes}`);
    const dia = (d: string) => page.locator(`[data-day="${mes}-${d}"]`);
    const post = page.getByRole("link", { name: /Já no Zernio/ });

    // sem confirmar, nada acontece
    const pergunta = page.waitForEvent("dialog").then((d) => d.dismiss());
    await post.dragTo(dia("20"));
    await pergunta;
    expect(pedidos).toHaveLength(0);

    page.on("dialog", (d) => d.accept());
    await post.dragTo(dia("20"));
    await expect(dia("20").getByRole("link", { name: /Já no Zernio/ })).toBeVisible();
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0].method).toBe("PUT");
    expect(pedidos[0].body.scheduledFor).toBe(`${mes}-21T01:30:00.000Z`);
    expect(pedidos[0].body.content).toBe("Legenda");
    expect(pedidos[0].body.mediaItems).toHaveLength(1);
    expect(await dataDe("e2e_ar_3")).toBe(`${mes}-21T01:30:00.000Z`);

    recusar = true;
    await post.dragTo(dia("15"));
    await expect(page.getByText(/O Zernio recusou/)).toBeVisible();
    await expect(dia("20").getByRole("link", { name: /Já no Zernio/ })).toBeVisible();
    expect(await dataDe("e2e_ar_3")).toBe(`${mes}-21T01:30:00.000Z`);
  } finally {
    server.close();
  }
});
