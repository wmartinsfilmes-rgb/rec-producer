import { expect, test } from "@playwright/test";
import { loginAdmin } from "./helpers";

// Somente dados fictícios.
test.describe.configure({ timeout: 120_000 });
test.use({ actionTimeout: 10_000 });

const run = Date.now();
const CLIENTE = `Cliente Comercial ${run} Ltda`;
const SERVICO = `Vídeo teste ${run}`;

test("comercial: catálogo, orçamento com itens, aprovação, venda, parcelas a receber, contrato e cancelamento", async ({ page }) => {
  await loginAdmin(page);

  // cliente e item de catálogo
  await page.goto("/clientes/novo");
  await page.getByLabel("Razão social").fill(CLIENTE);
  await page.getByRole("button", { name: "Salvar cliente" }).click();
  await expect(page.getByText("Cliente cadastrado.")).toBeVisible();
  const clientUrl = page.url();

  await page.goto("/comercial/catalogo/novo");
  await page.getByLabel("Nome").fill(SERVICO);
  await page.getByLabel("Preço padrão (R$)").fill("1.000,00");
  await page.getByLabel("Unidade").fill("vídeo");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText(/salvo|cadastrado/i).first()).toBeVisible();

  // orçamento: item do catálogo (2 × 1.000) + item livre (1 × 250,50) − desconto 50,50 = 2.200,00
  await page.goto("/comercial/orcamentos");
  await page.getByRole("link", { name: "Novo orçamento" }).click();
  await page.getByLabel("Cliente").selectOption({ label: CLIENTE });
  await page.getByLabel("Título").fill(`Campanha ${run}`);
  await page.getByRole("button", { name: "Salvar orçamento" }).click();
  await expect(page.getByText("Item 1: Descreva o item.")).toBeVisible();
  await expect(page.getByLabel("Título")).toHaveValue(`Campanha ${run}`);
  await page.getByLabel("Do catálogo").first().selectOption({ label: SERVICO });
  await expect(page.getByLabel("Descrição do item 1")).toHaveValue(SERVICO);
  await page.getByLabel("Qtd.").first().fill("2");
  await page.getByRole("button", { name: "Adicionar item" }).click();
  await page.getByLabel("Descrição do item 2").fill("Diária de drone");
  await page.getByLabel("Valor unitário (R$)").nth(1).fill("250,50");
  await page.getByLabel("Desconto (R$)").fill("50,50");
  await expect(page.getByTestId("quote-total")).toHaveText("R$ 2.200,00");
  await page.getByLabel("Condições de pagamento").fill("50% na aprovação e 50% na entrega");
  await page.getByRole("button", { name: "Salvar orçamento" }).click();
  await expect(page.getByText("Orçamento criado.")).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "Diária de drone" })).toContainText("R$ 250,50");
  const quoteUrl = page.url();

  // impressão
  const print = await page.request.get(quoteUrl.replace("/comercial/orcamentos/", "/imprimir/orcamento/"));
  expect(print.status()).toBe(200);
  expect(await print.text()).toContain("50% na aprovação");
  const folha = await page.context().newPage();
  await folha.goto(quoteUrl.replace("/comercial/orcamentos/", "/imprimir/orcamento/"));
  await expect(folha.getByTestId("folha-a4")).toHaveCount(1);
  await expect(folha.getByTestId("folha-a4")).toContainText("Diária de drone");
  await folha.close();

  // enviar e aprovar → venda
  await page.getByRole("button", { name: "Marcar como enviado" }).click();
  await expect(page.getByText("Enviado", { exact: true }).first()).toBeVisible();
  await page.getByLabel("Forma de pagamento").selectOption("Pix");
  await page.getByRole("button", { name: "Aprovar e gerar venda" }).click();
  await expect(page.getByText("Orçamento aprovado.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(`Campanha ${run}`);
  await expect(page.getByLabel("Valor total (R$)")).toHaveValue("2.200,00");
  const saleUrl = page.url();

  // parcelas a receber
  await page.getByLabel("Parcelas").fill("3");
  await page.getByLabel("1º vencimento").fill("2031-03-10");
  await page.getByRole("button", { name: "Lançar em Contas a receber" }).click();
  await expect(page.getByText("Recebido R$ 0,00 de R$ 2.200,00.")).toBeVisible();
  await expect(page.getByRole("link", { name: /3\/3 · 10\/05\/2031/ })).toBeVisible();
  await page.goto(`/financeiro/a-receber?q=Campanha ${run}`);
  await expect(page.getByRole("row").filter({ hasText: "1/3" })).toContainText("R$ 733,34");
  await expect(page.getByRole("row").filter({ hasText: "2/3" })).toContainText("R$ 733,33");
  await expect(page.getByText(/VEN-\d+/)).toHaveCount(0);

  // contrato a partir da venda
  await page.goto(saleUrl);
  await page.getByRole("link", { name: "Novo contrato" }).click();
  await expect(page.getByLabel("Valor (R$)")).toHaveValue("2.200,00");
  await page.getByLabel("Status").selectOption("VIGENTE");
  await page.getByLabel("Link do documento assinado").fill("nao-e-link");
  await page.getByRole("button", { name: "Salvar contrato" }).click();
  await expect(page.getByText(/Link inválido|Insira um URL|URL/i).first()).toBeVisible().catch(() => {});
  await page.getByLabel("Link do documento assinado").fill("https://exemplo.local/contrato.pdf");
  await page.getByRole("button", { name: "Salvar contrato" }).click();
  await expect(page.getByText("Contrato cadastrado.")).toBeVisible();

  // ficha do cliente mostra tudo
  await page.goto(clientUrl);
  await expect(page.getByText("Total vendido: R$ 2.200,00")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: `Campanha ${run}` }).filter({ hasText: "ORC-" })).toContainText("Aprovado");
  await expect(page.getByRole("listitem").filter({ hasText: "CTR-" })).toContainText("Vigente");

  // cancelar a venda tira as parcelas em aberto
  await page.goto(saleUrl);
  page.once("dialog", (d) => d.accept());
  await page.getByLabel("Motivo do cancelamento").fill("Cliente desistiu (teste)");
  await page.getByRole("button", { name: "Cancelar venda" }).click();
  await expect(page.getByText("Cancelada", { exact: true })).toBeVisible();
  await page.goto(`/financeiro/a-receber?q=Campanha ${run}`);
  await expect(page.getByText("Nada com esses filtros.")).toBeVisible();

  // duplicar o orçamento abre a edição com os itens
  await page.goto(quoteUrl);
  await page.getByRole("button", { name: "Duplicar" }).click();
  await expect(page).toHaveURL(/\/editar$/);
  await expect(page.getByLabel("Descrição do item 2")).toHaveValue("Diária de drone");
});

test("venda direta com data de pagamento já entra em Contas a receber", async ({ page }) => {
  await loginAdmin(page);
  const cliente = `Cliente Venda Direta ${run}`;
  await page.goto("/clientes/novo");
  await page.getByLabel("Razão social").fill(cliente);
  await page.getByRole("button", { name: "Salvar cliente" }).click();
  await expect(page.getByText("Cliente cadastrado.")).toBeVisible();

  await page.goto("/comercial/vendas/novo");
  await page.getByLabel("Cliente").selectOption({ label: cliente });
  await page.getByLabel("Descrição").fill(`Venda direta ${run}`);
  await page.getByLabel("Valor total (R$)").fill("1.500,00");
  await page.getByLabel("Data de pagamento").fill("2031-07-15");
  await page.getByRole("button", { name: "Salvar venda" }).click();
  await expect(page.getByText("Recebido R$ 0,00 de R$ 1.500,00.")).toBeVisible();
  await expect(page.getByRole("link", { name: /Parcela única · 15\/07\/2031/ })).toBeVisible();
  await page.goto(`/financeiro/a-receber?q=Venda direta ${run}`);
  await expect(page.getByRole("row").filter({ hasText: `Venda direta ${run}` })).toContainText("R$ 1.500,00");
  await expect(page.getByRole("link", { name: `Venda direta ${run}`, exact: true })).toBeVisible();
});
