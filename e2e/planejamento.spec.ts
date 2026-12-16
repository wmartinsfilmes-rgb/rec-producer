import "dotenv/config";
import { expect, test } from "@playwright/test";
import pg from "pg";
import { loginAdmin } from "./helpers";

const ANO = 2091; // ano só de teste, longe dos reais

async function sql(q: string, params: unknown[] = []) {
  const c = new pg.Client({ connectionString: process.env.DATABASE_URL?.replace(/\?.*$/, "") });
  await c.connect();
  try { return await c.query(q, params); } finally { await c.end(); }
}

async function limpar() {
  await sql(`DELETE FROM planejamentos WHERE ano = $1`, [ANO]);
  await sql(`DELETE FROM financial_entries WHERE description = 'e2e planejamento receita'`);
}

test.beforeEach(limpar);
test.afterAll(limpar);

test("planejamento: começa vazio, edita tudo, salva por ano e puxa receita do Financeiro", async ({ page }) => {
  await sql(`INSERT INTO financial_entries (id, type, description, amount, "competenceYear", "competenceMonth", "createdAt", "updatedAt")
    VALUES ('e2e_plan_r1', 'RECEITA', 'e2e planejamento receita', 4653583, $1, 1, now(), now()),
           ('e2e_plan_r2', 'RECEITA', 'e2e planejamento receita', 100000, $1, 1, now(), now())`, [ANO]);
  await loginAdmin(page);

  // Item novo no menu lateral
  await page.getByRole("link", { name: "Planejamento", exact: true }).first().click();
  await expect(page).toHaveURL(/\/planejamento/);

  await page.goto(`/planejamento?ano=${ANO}`);
  await expect(page.getByRole("heading", { name: `Planejamento Estratégico ${ANO}` })).toBeVisible();
  await expect(page.getByText("Este ano ainda não tem planejamento salvo.")).toBeVisible();

  // Ano novo abre já em edição e vazio
  await page.getByRole("button", { name: "Adicionar item" }).first().click();
  await page.getByLabel("Item 1").first().fill("Atendimento de qualidade");
  await page.getByLabel("Área do pilar estratégico", { exact: true }).fill("Comercial");
  await page.getByRole("button", { name: "Adicionar pilar" }).click();
  await page.getByLabel("Pilar 1", { exact: true }).fill("Gerar leads qualificados");
  await page.getByRole("button", { name: "Adicionar caminho" }).click();
  await page.getByLabel("Caminho 1", { exact: true }).fill("Conteúdo e indicações");
  await page.getByRole("button", { name: "Adicionar objetivo" }).click();
  await page.getByLabel("Objetivo 1", { exact: true }).fill("Ter 200 clientes até dezembro");

  // KPI manual + KPI automático (receita do Financeiro)
  const kpis = page.locator("section", { has: page.getByRole("heading", { name: "4. KPIs de Acompanhamento" }) });
  await kpis.getByRole("button", { name: "Adicionar linha" }).click();
  await kpis.getByLabel("Nome da linha 1", { exact: true }).fill("Novos Clientes");
  await kpis.getByLabel("Meta da Novos Clientes", { exact: true }).fill("200");
  await kpis.getByLabel("Jan. da Novos Clientes", { exact: true }).fill("9");
  await kpis.getByRole("button", { name: "Adicionar linha" }).click();
  await kpis.getByLabel("Nome da linha 2", { exact: true }).fill("Receita Mensal");
  await kpis.getByLabel("De onde vêm os números da Receita Mensal", { exact: true }).selectOption("receita");
  await kpis.getByLabel("Destacar").nth(1).check();

  const acoes = page.locator("section", { has: page.getByRole("heading", { name: "5. Ações" }) });
  await acoes.getByRole("button", { name: "Adicionar linha" }).click();
  await acoes.getByLabel("Nome da linha 1", { exact: true }).fill("Eventos");
  await acoes.getByLabel("Meta da Eventos", { exact: true }).fill("10");

  await page.getByRole("button", { name: "Salvar planejamento" }).click();
  await expect(page.getByText("Planejamento salvo.")).toBeVisible();

  // Modo leitura, igual ao layout
  await expect(page.getByText("Atendimento de qualidade")).toBeVisible();
  await expect(page.getByRole("heading", { name: "2. Pilar estratégico (Comercial)" })).toBeVisible();
  await expect(page.getByText("Gerar leads qualificados")).toBeVisible();
  await expect(kpis.getByRole("row", { name: /Receita Mensal/ })).toContainText("47.535,83");
  await expect(kpis.getByRole("row", { name: /Receita Mensal/ })).toContainText("R$ 47.535,83");
  await expect(acoes.getByRole("row", { name: /Eventos/ })).toContainText("10");

  // Marcar objetivo salva na hora e sobrevive ao recarregar
  await page.getByRole("checkbox", { name: "Ter 200 clientes até dezembro" }).check();
  await expect(page.getByText("Planejamento salvo.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("checkbox", { name: "Ter 200 clientes até dezembro" })).toBeChecked();
  const salvo = await sql(`SELECT dados FROM planejamentos WHERE ano = $1`, [ANO]);
  expect(salvo.rows[0].dados.objetivos[0]).toEqual({ texto: "Ter 200 clientes até dezembro", feito: true });

  // Editar de novo, excluir linha e cancelar não muda nada
  await page.getByRole("button", { name: "Editar planejamento" }).click();
  await acoes.getByRole("button", { name: "Excluir Eventos" }).click();
  await page.getByRole("button", { name: "Cancelar" }).click();
  await expect(acoes.getByRole("row", { name: /Eventos/ })).toBeVisible();

  // Outro ano continua independente
  await page.goto(`/planejamento?ano=${ANO + 1}`);
  await expect(page.getByText("Este ano ainda não tem planejamento salvo.")).toBeVisible();
  await expect(page.getByText("Atendimento de qualidade")).toHaveCount(0);

  // Pelo menu (grupo Administrativo) a página abre direto em 2027, sem seletor de ano
  await page.goto("/");
  await page.getByRole("link", { name: "Planejamento", exact: true }).first().click();
  await expect(page.getByRole("heading", { name: "Planejamento Estratégico 2027" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Ano" })).toHaveCount(0);
});
