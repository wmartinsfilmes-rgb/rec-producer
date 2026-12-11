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
  await loginAdmin(page);
  await page.goto("/marketing/instagram");
  const card = page.getByTestId("conectar-instagram");
  await expect(card).toContainText("Conectar o Instagram da produtora");
  await expect(card).toContainText("/api/instagram/retorno");
  await expect(page.getByTestId("perfil-instagram")).toHaveCount(0);
});

test("instagram conectado: perfil, gráficos por dia/semana/mês e grade", async ({ page }) => {
  test.skip(!dbUrl, "sem DATABASE_URL");
  await sql(`DELETE FROM instagram_accounts`);
  await sql(`INSERT INTO instagram_accounts (id, "igUserId", username, name, biography, "followersCount", "followsCount", "mediaCount", "tokenEnc", "tokenExpiresAt", "lastSyncAt", "createdAt", "updatedAt")
             VALUES ('e2e_ig', '999', 'perfil.exemplo', 'Perfil Exemplo', 'Bio de exemplo', 1234, 56, 2, 'x', now() + interval '50 days', now(), now(), now())`);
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
