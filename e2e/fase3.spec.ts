import { expect, test } from "@playwright/test";
import { fakeCnpj, fakeCpf, loginAdmin } from "./helpers";

const run = Date.now();
const RAZAO = `Empresa Fictícia ${run} Ltda`;
const FANTASIA = `Fictícia ${run}`;
const CNPJ = fakeCnpj(run);
const PF = `Cliente Pessoa ${run}`;

test("clientes: cadastro PJ e PF, contatos, histórico, filtros, exportação e exclusão", async ({ page }) => {
  await loginAdmin(page);
  await page.getByRole("link", { name: "Clientes" }).click();
  await expect(page).toHaveURL("/clientes");

  // PJ com CNPJ inválido mantém os dados
  await page.getByRole("link", { name: "Novo cliente" }).click();
  await page.getByLabel("Razão social").fill(RAZAO);
  await page.getByLabel("CNPJ").fill("11.111.111/1111-11");
  await page.getByLabel("CEP").fill("123");
  await page.getByRole("button", { name: "Salvar cliente" }).click();
  await expect(page.getByText("CNPJ inválido.")).toBeVisible();
  await expect(page.getByText("CEP com 8 dígitos.")).toBeVisible();
  await expect(page.getByLabel("Razão social")).toHaveValue(RAZAO);

  // PJ válido
  await page.getByLabel("CNPJ").fill(CNPJ);
  await page.getByLabel("CEP").fill("86700-000");
  await page.getByLabel("Nome fantasia").fill(FANTASIA);
  await page.getByLabel("Origem").fill("Instagram");
  await page.getByLabel("WhatsApp").fill("(43) 98888-7777");
  await page.getByLabel("Instagram").fill("@ficticia");
  await page.getByLabel("Cidade").fill("Arapongas");
  await page.getByLabel("UF").selectOption("PR");
  await page.getByRole("button", { name: "Salvar cliente" }).click();
  await expect(page.getByText("Cliente cadastrado.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(FANTASIA);
  const url = page.url();

  // mesmo CNPJ não pode repetir
  await page.goto("/clientes/novo");
  await page.getByLabel("Razão social").fill("Outra");
  await page.getByLabel("CNPJ").fill(CNPJ);
  await page.getByRole("button", { name: "Salvar cliente" }).click();
  await expect(page.getByText(`Já cadastrado para ${RAZAO}.`)).toBeVisible();

  // PF: rótulos mudam e CPF é validado
  await page.goto("/clientes/novo");
  await page.getByLabel("Pessoa física").check();
  await expect(page.getByLabel("Nome fantasia")).toHaveCount(0);
  await page.getByLabel("Nome completo").fill(PF);
  await page.getByLabel("CPF").fill(fakeCpf(run));
  await page.getByLabel("Origem").fill("Indicação");
  await page.getByRole("button", { name: "Salvar cliente" }).click();
  await expect(page.getByText("Cliente cadastrado.")).toBeVisible();

  // Contatos
  await page.goto(url);
  await page.getByRole("button", { name: "Adicionar contato" }).click();
  await page.getByLabel("Nome", { exact: true }).fill(`Contato Um ${run}`);
  await page.getByLabel("Cargo").fill("Marketing");
  await page.getByLabel("Contato principal").check();
  await page.getByRole("button", { name: "Adicionar contato" }).click();
  await expect(page.getByText("Contato adicionado.")).toBeVisible();
  await expect(page.getByLabel("Nome", { exact: true })).toHaveValue(""); // formulário limpo
  await page.getByLabel("Nome", { exact: true }).fill(`Contato Dois ${run}`);
  await page.getByRole("button", { name: "Adicionar contato" }).click();
  await expect(page.locator("li", { hasText: `Contato Dois ${run}` }).first()).toBeVisible();
  // editar contato
  await page.getByRole("button", { name: `Editar Contato Dois ${run}` }).click();
  await page.getByLabel("Cargo").first().fill("Diretoria");
  await page.getByRole("button", { name: "Salvar contato" }).click();
  await expect(page.getByText("Diretoria")).toBeVisible();
  // remover contato
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: `Remover Contato Dois ${run}` }).click();
  await expect(page.getByRole("button", { name: `Remover Contato Dois ${run}` })).toHaveCount(0);

  // Histórico
  await page.getByLabel("Tipo").selectOption("REUNIAO");
  await page.getByLabel("O que foi conversado").fill("Reunião de briefing fictícia para teste.");
  await page.getByRole("button", { name: "Registrar interação" }).click();
  await expect(page.getByText("Interação registrada.")).toBeVisible();
  await expect(page.getByText("Reunião de briefing fictícia para teste.")).toBeVisible();
  await expect(page.getByLabel("O que foi conversado")).toHaveValue("");
  // data no futuro é recusada
  await page.getByLabel("Quando").fill("2099-01-01T10:00");
  await page.getByLabel("O que foi conversado").fill("Futuro");
  await page.getByRole("button", { name: "Registrar interação" }).click();
  await expect(page.getByText(/não pode estar no futuro/)).toBeVisible();

  // Edição
  await page.getByRole("link", { name: "Editar" }).click();
  await page.getByLabel("Status").selectOption("false");
  await page.getByRole("button", { name: "Salvar cliente" }).click();
  await expect(page.getByText("Cliente atualizado.")).toBeVisible();
  await expect(page.getByText("Inativo")).toBeVisible();

  // Filtros e busca por contato e telefone
  await page.goto(`/clientes?q=${encodeURIComponent(`Contato Um ${run}`)}`);
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.goto(`/clientes?q=98888777&status=inativo`);
  await expect(page.getByRole("link", { name: FANTASIA })).toBeVisible();
  await page.goto(`/clientes?q=${run}&tipo=PF`);
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.getByRole("link", { name: PF })).toBeVisible();

  // Exportação
  const csv = await (await page.request.get(`/api/clientes/csv?q=${run}`)).text();
  expect(csv).toContain(RAZAO);
  expect(csv).toContain(PF);
  expect(csv).toContain("@ficticia");

  // Exclusão
  await page.goto(url);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Excluir" }).click();
  await expect(page).toHaveURL(/\/clientes$/);
  await page.goto(`/clientes?q=${encodeURIComponent(RAZAO)}`);
  await expect(page.getByText("Nenhum cliente encontrado com esses filtros.")).toBeVisible();
});
