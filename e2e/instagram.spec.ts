import "dotenv/config";
import { expect, test } from "@playwright/test";
import pg from "pg";
import { loginAdmin } from "./helpers";

// Conta e números FICTÍCIOS gravados direto no banco de teste (a Meta não é chamada).
test.describe.configure({ timeout: 90_000, mode: "serial" });
test.use({ actionTimeout: 10_000 });

const dbUrl = process.env.DATABASE_URL?.replace(/\?.*$/, "");

async function sql(q: string, params: unknown[] = []) {
  const c = new pg.Client({ connectionString: dbUrl });
  await c.connect();
  try { return await c.query(q, params); } finally { await c.end(); }
}

test("instagram sem conexão mostra o passo a passo, sem números inventados", async ({ page }) => {
  await sql(`DELETE FROM instagram_accounts`);
  // conta antiga do app da Meta fica guardada no banco, mas fora da tela
  await sql(`INSERT INTO instagram_accounts (id, "igUserId", username, "tokenEnc", "tokenExpiresAt", "createdAt", "updatedAt") VALUES ('e2e_ig_meta', '555', 'antiga.meta', 'x', now(), now(), now())`);
  await loginAdmin(page);
  await page.goto("/marketing/instagram");
  await expect(page.getByText("antiga.meta")).toHaveCount(0);
  const card = page.getByTestId("conectar-instagram");
  await expect(card).toContainText("Conectar um Instagram");
  await expect(card).toContainText("Zernio");
  // conectar não pede cliente: não há seletor de cliente na tela
  await expect(page.getByTestId("perfil-picker")).toHaveCount(0);
  await expect(page.getByTestId("perfil-instagram")).toHaveCount(0);
});

test("instagram conectado: perfil, gráficos por dia/semana/mês e grade", async ({ page }) => {
  test.skip(!dbUrl, "sem DATABASE_URL");
  await sql(`DELETE FROM instagram_accounts`);
  await sql(`INSERT INTO instagram_accounts (fonte, id, "igUserId", username, name, biography, "followersCount", "followsCount", "mediaCount", "tokenEnc", "tokenExpiresAt", "lastSyncAt", "createdAt", "updatedAt")
             VALUES ('zernio', 'e2e_ig', '999', 'perfil.exemplo', 'Perfil Exemplo', 'Bio de exemplo', 1234, 56, 2, 'x', now() + interval '50 days', now(), now(), now())`);
  const today = new Date(Date.now() - 3 * 3600_000);
  for (let i = 0; i < 10; i++) {
    const d = new Date(today.getTime() - i * 86400_000).toISOString().slice(0, 10);
    await sql(`INSERT INTO instagram_days (id, "accountId", date, likes, comments, follows, unfollows, "updatedAt") VALUES ($1, 'e2e_ig', $2, 10, 2, 3, 1, now())`, [`e2e_d${i}`, d]);
  }
  await sql(`INSERT INTO instagram_media (id, "accountId", "igMediaId", caption, "mediaType", permalink, timestamp, "likeCount", "commentsCount", "updatedAt")
             VALUES ('e2e_m1', 'e2e_ig', 'm1', 'Post exemplo', 'IMAGE', 'https://www.instagram.com/p/exemplo/', now(), 7, 1, now())`);

  await loginAdmin(page);
  await page.goto("/marketing/instagram");
  const perfil = page.getByTestId("perfil-instagram");
  await expect(perfil).toContainText("perfil.exemplo");
  await expect(perfil).toContainText("1.234 seguidores");
  await expect(page.getByText("últimos 30 dias").first()).toBeVisible();
  await expect(page.getByText("+20")).toBeVisible(); // 10 dias × (3 − 1)
  await expect(page.getByText("100", { exact: true })).toBeVisible(); // curtidas
  await page.getByRole("tab", { name: "Por mês" }).click();
  await expect(page.getByText("últimos 12 meses").first()).toBeVisible();
  await expect(page.locator('a[href="https://www.instagram.com/p/exemplo/"]')).toBeVisible();

  await sql(`DELETE FROM instagram_accounts`);
});

test("instagram de vários clientes: cada perfil com sua conta e seu calendário", async ({ page }) => {
  test.skip(!dbUrl, "sem DATABASE_URL");
  await sql(`DELETE FROM instagram_accounts`);
  await sql(`DELETE FROM social_posts WHERE id LIKE 'e2e_mc%'`);
  await sql(`DELETE FROM clients WHERE id IN ('e2e_cli_ig', 'e2e_cli_sem')`);
  await sql(`INSERT INTO clients (id, name, "tradeName", active, "createdAt", "updatedAt") VALUES
             ('e2e_cli_ig', 'Cliente Insta Ltda', 'Loja Exemplo', true, now(), now()),
             ('e2e_cli_sem', 'Cliente Sem Instagram', NULL, true, now(), now())`);
  await sql(`INSERT INTO instagram_accounts (fonte, id, "igUserId", "clientId", username, "followersCount", "tokenEnc", "tokenExpiresAt", "lastSyncAt", "createdAt", "updatedAt") VALUES
             ('zernio', 'e2e_ig_rec', '777', NULL, 'rec.exemplo', 144, 'x', now() + interval '50 days', now(), now() - interval '1 day', now()),
             ('zernio', 'e2e_ig_cli', '888', 'e2e_cli_ig', 'loja.exemplo', 321, 'x', now() + interval '50 days', now(), now(), now())`);
  const when = new Date(Date.now() + 2 * 86400_000).toISOString();
  await sql(`INSERT INTO social_posts (id, title, format, status, "scheduledAt", "clientId", "createdAt", "updatedAt") VALUES
             ('e2e_mc1', 'Post da loja exemplo', 'REELS', 'AGENDADO', $1, 'e2e_cli_ig', now(), now()),
             ('e2e_mc2', 'Post da produtora exemplo', 'REELS', 'AGENDADO', $1, NULL, now(), now())`, [when]);

  await loginAdmin(page);
  // sem ?perfil abre o primeiro Instagram conectado; o seletor só lista contas conectadas, pelo @
  await page.goto("/marketing/instagram");
  await expect(page.getByTestId("perfil-instagram")).toContainText("rec.exemplo");
  await expect(page.getByTestId("perfil-picker").locator("option")).toHaveText(["@rec.exemplo", "@loja.exemplo · Loja Exemplo"]);
  await expect(page.getByText("Post da produtora exemplo")).toBeVisible();
  await expect(page.getByText("Post da loja exemplo")).toHaveCount(0);

  // troca para o Instagram do cliente pelo seletor
  await page.getByTestId("perfil-picker").selectOption("e2e_ig_cli");
  await expect(page).toHaveURL(/perfil=e2e_ig_cli/);
  await expect(page.getByTestId("perfil-instagram")).toContainText("loja.exemplo");
  await expect(page.getByTestId("perfil-instagram")).toContainText("321 seguidores");
  await expect(page.getByText("Post da loja exemplo")).toBeVisible();
  await expect(page.getByText("Post da produtora exemplo")).toHaveCount(0);

  // calendário do Instagram do cliente mostra só os posts dele; "Todos os perfis" mostra os dois
  const mes = when.slice(0, 7);
  await page.goto(`/marketing/calendario?mes=${mes}&perfil=e2e_ig_cli`);
  await expect(page.getByRole("heading", { name: /loja\.exemplo/ })).toBeVisible();
  await expect(page.getByText(/Post da loja exemplo/)).toBeVisible();
  await expect(page.getByText(/Post da produtora exemplo/)).toHaveCount(0);
  await page.getByTestId("perfil-picker").selectOption("todos");
  await expect(page.getByText(/Post da produtora exemplo/)).toBeVisible();
  await expect(page.getByText(/Post da loja exemplo/)).toBeVisible();

  // novo post a partir do Instagram do cliente já vem com o cliente escolhido
  await page.goto("/marketing/instagram?perfil=e2e_ig_cli");
  await page.getByRole("link", { name: "Novo post" }).click();
  await expect(page.locator("#clientId")).toHaveValue("e2e_cli_ig");
  // campo "Perfil / cliente" do post lista só os perfis do Zernio (não todos os clientes do CRM)
  await expect(page.locator("#clientId option")).toHaveText(["@rec.exemplo · Produtora", "@loja.exemplo · Loja Exemplo"]);

  // post antigo de um cliente sem perfil no Zernio continua ligado a ele
  await sql(`INSERT INTO social_posts (id, title, format, status, "clientId", "createdAt", "updatedAt") VALUES ('e2e_mc3', 'Post de cliente sem Zernio', 'REELS', 'IDEIA', 'e2e_cli_sem', now(), now())`);
  await page.goto("/marketing/instagram/e2e_mc3");
  await expect(page.locator("#clientId")).toHaveValue("e2e_cli_sem");
  await expect(page.locator("#clientId option")).toHaveText(["Cliente Sem Instagram (sem perfil do Zernio)", "@rec.exemplo · Produtora", "@loja.exemplo · Loja Exemplo"]);


  // perfil do Zernio ligado a um cliente excluído do CRM: o post salva normalmente
  await sql(`UPDATE clients SET "deletedAt" = now() WHERE id = 'e2e_cli_ig'`);
  await page.goto("/marketing/instagram/novo?cliente=e2e_cli_ig");
  await expect(page.locator("#clientId")).toHaveValue("e2e_cli_ig");
  await page.locator("#title").fill("Post e2e cliente excluído");
  await page.getByRole("button", { name: "Salvar post" }).click();
  await expect(page.getByText("Cliente não encontrado.")).toHaveCount(0);
  await expect.poll(async () => (await sql(`SELECT "clientId" FROM social_posts WHERE title = 'Post e2e cliente excluído'`)).rows[0]?.clientId).toBe("e2e_cli_ig");
  await sql(`DELETE FROM social_posts WHERE title = 'Post e2e cliente excluído'`);

  await sql(`DELETE FROM instagram_accounts`);
  await sql(`DELETE FROM social_posts WHERE id LIKE 'e2e_mc%'`);
  await sql(`DELETE FROM clients WHERE id IN ('e2e_cli_ig', 'e2e_cli_sem')`);
});
