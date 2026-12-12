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

test("calendário do cliente: com as alterações ligadas, o cliente muda data e texto; post enviado ao Instagram fica travado", async ({ page, browser }) => {
  const agora = new Date();
  const futuro = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() + 1, 10, 15)); // dia 10 do mês que vem, 12h em Brasília
  const mes = futuro.toISOString().slice(0, 7);
  await sql(`DELETE FROM social_posts WHERE id LIKE 'e2e_la_%' OR "clientId" = 'e2e_la_cli'`);
  await sql(`DELETE FROM instagram_accounts WHERE id = 'e2e_la_conta'`);
  await sql(`DELETE FROM clients WHERE id = 'e2e_la_cli'`);
  await sql(`INSERT INTO clients (id, name, active, "createdAt", "updatedAt") VALUES ('e2e_la_cli', 'Academia Altera', true, now(), now())`);
  await sql(`INSERT INTO instagram_accounts (id, "igUserId", "clientId", username, fonte, "tokenEnc", "tokenExpiresAt", "updatedAt") VALUES ('e2e_la_conta', 'ig_la_1', 'e2e_la_cli', 'academia.altera', 'zernio', 'x', now() + interval '1 year', now())`);
  await sql(
    `INSERT INTO social_posts (id, title, format, status, "scheduledAt", caption, "clientId", "zernioPostId", "zernioStatus", "createdAt", "updatedAt") VALUES
      ('e2e_la_1', 'Treino de pernas', 'REELS', 'PRODUCAO', $1, 'Legenda antiga', 'e2e_la_cli', NULL, NULL, now(), now()),
      ('e2e_la_2', 'Aula experimental', 'FOTO', 'AGENDADO', $1, 'Já agendado', 'e2e_la_cli', 'zp_x', 'scheduled', now(), now())`,
    [futuro],
  );

  await loginAdmin(page);
  await page.goto(`/marketing/calendario?mes=${mes}&perfil=e2e_la_conta`);
  const cartao = page.getByTestId("link-cliente");
  await cartao.getByRole("button", { name: "Gerar link para o cliente" }).click();
  const caminho = new URL(await cartao.getByLabel("Link do cliente").inputValue()).pathname;
  await expect(page.getByTestId("alteracoes-cliente")).toContainText("desligadas");

  const cliente = await browser.newContext();
  const visita = await cliente.newPage();
  await visita.goto(`${caminho}?mes=${mes}`);
  await expect(visita.getByTestId("post-cliente")).toHaveCount(2);
  await expect(visita.getByRole("button", { name: "Mudar data ou texto" })).toHaveCount(0);

  await page.getByRole("button", { name: "Ligar alterações" }).click();
  // "desligadas" também contém "ligadas": espera o botão trocar
  await expect(page.getByRole("button", { name: "Desligar alterações" })).toBeVisible();
  await expect(page.getByTestId("alteracoes-cliente")).toContainText("Alterações do cliente: ligadas");

  await visita.reload();
  // só o post que ainda não foi ao Instagram pode ser mudado
  await expect(visita.getByRole("button", { name: "Mudar data ou texto" })).toHaveCount(1);
  await expect(visita.getByText("Já enviado ao Instagram")).toBeVisible();
  const post = visita.getByTestId("post-cliente").filter({ hasText: "Treino de pernas" });
  await post.getByRole("button", { name: "Mudar data ou texto" }).click();
  await post.getByLabel("Dia").fill(`${mes}-12`);
  await post.getByLabel("Hora").fill("18:30");
  await post.getByLabel("Legenda").fill("Legenda nova escrita pelo cliente");
  await post.getByRole("button", { name: "Salvar alteração" }).click();
  await expect(post.getByText("Alteração salva.")).toBeVisible();
  const salvo = (await sql(`SELECT "scheduledAt", caption FROM social_posts WHERE id = 'e2e_la_1'`)).rows[0];
  expect(salvo.caption).toBe("Legenda nova escrita pelo cliente");
  expect(new Date(salvo.scheduledAt).toISOString()).toBe(`${mes}-12T21:30:00.000Z`);
  const log = (await sql(`SELECT before FROM activity_logs WHERE "entityId" = 'e2e_la_1' ORDER BY "createdAt" DESC LIMIT 1`)).rows[0];
  expect(log.before.caption).toBe("Legenda antiga");

  // o cliente sugere um post novo no mês
  await visita.getByRole("button", { name: "Sugerir um post" }).click();
  await visita.getByLabel("Ideia do post").fill("Vídeo de aniversário");
  await visita.locator("#sug-data").fill(`${mes}-15`);
  await visita.getByLabel("Formato").selectOption("REELS");
  await visita.getByRole("button", { name: "Enviar sugestão" }).click();
  await expect(visita.getByText("Sugestão enviada para a REC Producer.")).toBeVisible();
  await visita.reload();
  await expect(visita.getByTestId("post-cliente").filter({ hasText: "Vídeo de aniversário" })).toContainText("Sugestão sua");
  const sug = (await sql(`SELECT id, status, "scheduledAt", "sugeridoPeloCliente" FROM social_posts WHERE "clientId" = 'e2e_la_cli' AND title = 'Vídeo de aniversário'`)).rows[0];
  expect(sug.status).toBe("IDEIA");
  expect(sug.sugeridoPeloCliente).toBe(true);
  expect(new Date(sug.scheduledAt).toISOString()).toBe(`${mes}-15T15:00:00.000Z`);
  await page.goto(`/marketing/calendario?mes=${mes}&perfil=e2e_la_conta`);
  await expect(page.locator(`[data-day="${mes}-15"]`).getByLabel("sugestão do cliente")).toBeVisible();
  await page.goto(`/marketing/instagram/${sug.id}`);
  await expect(page.getByTestId("sugestao-cliente")).toBeVisible();

  // o cliente exclui a própria sugestão (vai para a lixeira, nada é apagado de vez); post da REC não tem Excluir
  await expect(visita.getByTestId("post-cliente").filter({ hasText: "Treino de pernas" }).getByRole("button", { name: "Excluir" })).toHaveCount(0);
  visita.once("dialog", (d) => d.accept());
  await visita.getByTestId("post-cliente").filter({ hasText: "Vídeo de aniversário" }).getByRole("button", { name: "Excluir" }).click();
  await expect(visita.getByTestId("post-cliente").filter({ hasText: "Vídeo de aniversário" })).toHaveCount(0);
  expect((await sql(`SELECT "deletedAt" IS NOT NULL AS apagado FROM social_posts WHERE id = $1`, [sug.id])).rows[0].apagado).toBe(true);

  // no sistema, o post avisa que o cliente mudou
  await page.goto("/marketing/instagram/e2e_la_1");
  await expect(page.getByTestId("mudanca-cliente")).toContainText("legenda");

  // desligando, o cliente volta a só ver
  await page.goto(`/marketing/calendario?mes=${mes}&perfil=e2e_la_conta`);
  await page.getByRole("button", { name: "Desligar alterações" }).click();
  await expect(page.getByRole("button", { name: "Ligar alterações" })).toBeVisible();
  await visita.reload();
  await expect(visita.getByRole("button", { name: "Mudar data ou texto" })).toHaveCount(0);
  await cliente.close();

  await sql(`DELETE FROM social_posts WHERE id LIKE 'e2e_la_%' OR "clientId" = 'e2e_la_cli'`);
  await sql(`DELETE FROM instagram_accounts WHERE id = 'e2e_la_conta'`);
  await sql(`DELETE FROM clients WHERE id = 'e2e_la_cli'`);
});
