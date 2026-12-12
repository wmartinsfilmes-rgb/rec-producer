import "dotenv/config";
import { expect, test } from "@playwright/test";
import pg from "pg";
import { loginAdmin } from "./helpers";

test.describe.configure({ timeout: 90_000 });

const dbUrl = process.env.DATABASE_URL?.replace(/\?.*$/, "");
async function sql(q: string, params: unknown[] = []) {
  const c = new pg.Client({ connectionString: dbUrl });
  await c.connect();
  try { return await c.query(q, params); } finally { await c.end(); }
}

test("calendário do cliente: gera link só de leitura, troca e desliga", async ({ page, browser }) => {
  const agora = new Date();
  const mes = `${agora.getUTCFullYear()}-${String(agora.getUTCMonth() + 1).padStart(2, "0")}`;
  const dia10 = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), 10, 15)); // 12h em Brasília
  await sql(`DELETE FROM social_posts WHERE id LIKE 'e2e_lc_%'`);
  await sql(`DELETE FROM instagram_accounts WHERE id = 'e2e_lc_conta'`);
  await sql(`DELETE FROM clients WHERE id IN ('e2e_lc_cli', 'e2e_lc_outro')`);
  await sql(`INSERT INTO clients (id, name, "tradeName", active, "createdAt", "updatedAt") VALUES ('e2e_lc_cli', 'Padaria Link Ltda', 'Padaria Link', true, now(), now()), ('e2e_lc_outro', 'Outro Cliente', NULL, true, now(), now())`);
  await sql(`INSERT INTO instagram_accounts (id, "igUserId", "clientId", username, fonte, "tokenEnc", "tokenExpiresAt", "updatedAt") VALUES ('e2e_lc_conta', 'ig_lc_1', 'e2e_lc_cli', 'padaria.link', 'zernio', 'x', now() + interval '1 year', now())`);
  await sql(
    `INSERT INTO social_posts (id, title, format, status, "scheduledAt", caption, "clientId", notes, "createdAt", "updatedAt") VALUES
      ('e2e_lc_1', 'Pão de fermentação natural', 'REELS', 'AGENDADO', $1, 'Legenda do pão quentinho', 'e2e_lc_cli', 'NOTA INTERNA SECRETA', now(), now()),
      ('e2e_lc_2', 'Post de outro cliente', 'FOTO', 'AGENDADO', $1, 'Não deve aparecer', 'e2e_lc_outro', NULL, now(), now())`,
    [dia10],
  );

  await loginAdmin(page);
  await page.goto(`/marketing/calendario?mes=${mes}&perfil=e2e_lc_conta`);
  const cartao = page.getByTestId("link-cliente");
  await cartao.getByRole("button", { name: "Gerar link para o cliente" }).click();
  await expect(cartao.getByText("Link gerado. Copie e mande para o cliente.")).toBeVisible();
  const link1 = await cartao.getByLabel("Link do cliente").inputValue();
  expect(link1).toMatch(/\/calendario-cliente\/[A-Za-z0-9_-]{32}$/);
  const caminho1 = new URL(link1).pathname;

  // o cliente abre sem login e vê só os posts do perfil dele, sem nada interno
  const cliente = await browser.newContext();
  const visita = await cliente.newPage();
  await visita.goto(`${caminho1}?mes=${mes}`);
  await expect(visita.getByRole("heading", { name: /@padaria\.link/ })).toBeVisible();
  await expect(visita.getByTestId("post-cliente")).toHaveCount(1);
  await expect(visita.getByTestId("post-cliente")).toContainText("Pão de fermentação natural");
  await expect(visita.getByTestId("post-cliente")).toContainText("Legenda do pão quentinho");
  await expect(visita.getByTestId("post-cliente")).toContainText("Agendado");
  await expect(visita.locator("body")).not.toContainText("NOTA INTERNA SECRETA");
  await expect(visita.locator("body")).not.toContainText("Post de outro cliente");
  await expect(visita.locator("a[href^='/marketing'], a[href^='/clientes']")).toHaveCount(0);

  // gerar novo: o link antigo para de abrir
  page.once("dialog", (d) => d.accept());
  await cartao.getByRole("button", { name: "Gerar novo" }).click();
  await expect(cartao.getByText("Link novo gerado. O link anterior não abre mais.")).toBeVisible();
  const link2 = await cartao.getByLabel("Link do cliente").inputValue();
  expect(link2).not.toBe(link1);
  expect((await visita.goto(caminho1))?.status()).toBe(404);
  expect((await visita.goto(new URL(link2).pathname))?.status()).toBe(200);

  // desligar: ninguém abre mais, e os posts continuam no sistema
  page.once("dialog", (d) => d.accept());
  await cartao.getByRole("button", { name: "Desligar" }).click();
  await expect(cartao.getByText(/Link desligado/)).toBeVisible();
  await expect(cartao.getByRole("button", { name: "Gerar link para o cliente" })).toBeVisible();
  expect((await visita.goto(new URL(link2).pathname))?.status()).toBe(404);
  expect((await sql(`SELECT count(*)::int AS n FROM social_posts WHERE id LIKE 'e2e_lc_%' AND "deletedAt" IS NULL`)).rows[0].n).toBe(2);
  await cliente.close();

  await sql(`DELETE FROM social_posts WHERE id LIKE 'e2e_lc_%'`);
  await sql(`DELETE FROM instagram_accounts WHERE id = 'e2e_lc_conta'`);
  await sql(`DELETE FROM clients WHERE id IN ('e2e_lc_cli', 'e2e_lc_outro')`);
});
