import "dotenv/config";
import { expect, test } from "@playwright/test";
import pg from "pg";
import { loginAdmin } from "./helpers";

async function sql(q: string) {
  const c = new pg.Client({ connectionString: process.env.DATABASE_URL?.replace(/\?.*$/, "") });
  await c.connect();
  try { return await c.query(q); } finally { await c.end(); }
}
const limpar = () => sql(`DELETE FROM anotacoes_marketing WHERE titulo LIKE 'e2e %'`);
test.beforeEach(limpar);
test.afterAll(limpar);

test("anotações: cria, edita, marca como aplicada, filtra e exclui", async ({ page }) => {
  await loginAdmin(page);
  const menu = page.locator('[data-nav-group="destaque"]').first().getByRole("link");
  await expect(menu.nth(0)).toHaveText("Visão geral");
  await expect(menu.nth(1)).toHaveText("Anotações");
  await menu.nth(1).click();
  await expect(page).toHaveURL("/marketing/anotacoes");

  await page.getByRole("button", { name: "Nova anotação" }).click();
  await page.getByRole("button", { name: "Salvar anotação" }).click();
  await expect(page.getByText("Escreva um título.")).toBeVisible();
  await page.getByLabel("Título").fill("e2e Gancho");
  await page.getByLabel("Curso (opcional)").fill("e2e Curso A");
  await page.getByLabel("Anotação", { exact: true }).fill("Linha 1\nLinha 2");
  await page.getByRole("button", { name: "Salvar anotação" }).click();
  const nota = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: /^e2e Gancho/ }) });
  await expect(nota).toContainText("e2e Curso A");

  await nota.getByRole("button", { name: "Editar e2e Gancho" }).click();
  await page.getByLabel("Título").fill("e2e Gancho novo");
  await page.getByRole("button", { name: "Salvar anotação" }).click();
  await expect(page.getByRole("heading", { name: "e2e Gancho novo" })).toBeVisible();

  await nota.getByRole("checkbox", { name: "Já apliquei" }).click();
  await expect(nota.getByRole("checkbox")).toBeChecked();
  await page.reload();
  await expect(nota.getByRole("checkbox")).toBeChecked();
  await page.getByLabel("Situação").selectOption("aplicar");
  await expect(nota).toHaveCount(0);
  await page.getByLabel("Situação").selectOption("aplicadas");
  await page.getByLabel("Buscar nas anotações").fill("linha 2");
  await expect(nota).toBeVisible();

  page.once("dialog", (d) => d.accept());
  await nota.getByRole("button", { name: "Excluir e2e Gancho novo" }).click();
  await expect(nota).toHaveCount(0);
  const r = await sql(`SELECT texto, "deletedAt" FROM anotacoes_marketing WHERE titulo = 'e2e Gancho novo'`);
  expect(r.rows[0].texto).toBe("Linha 1\nLinha 2");
  expect(r.rows[0].deletedAt).not.toBeNull();
});
