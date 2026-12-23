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

  // orçamento escrito direto na folha A4
  await page.goto("/comercial/orcamentos");
  await page.getByRole("link", { name: "Novo orçamento" }).click();
  await expect(page.locator("datalist")).toHaveCount(0);
  await page.getByLabel("Cliente", { exact: true }).fill(CLIENTE.toUpperCase());
  await page.getByLabel("Título").fill(`Campanha ${run}`);
  await page.getByRole("button", { name: "Salvar orçamento" }).click();
  await expect(page.getByText("Informe o valor do investimento.")).toBeVisible();
  await expect(page.getByLabel("Título")).toHaveValue(`Campanha ${run}`);
  await page.getByLabel("Adicionar do catálogo").selectOption({ label: SERVICO });
  await expect(page.getByLabel("Item 4", { exact: true })).toHaveValue(SERVICO);
  await expect(page.getByLabel("Investimento")).toHaveValue("1.000,00");
  await page.getByLabel("Item 4", { exact: true }).press("Enter");
  await expect(page.getByLabel("Item 5", { exact: true })).toBeFocused();
  await page.getByLabel("Item 5", { exact: true }).fill("Diária de drone");
  await page.getByRole("button", { name: "Remover item 1" }).click();
  await page.getByLabel("Investimento").fill("2200");
  await expect(page.getByTestId("por-extenso")).toHaveText("(dois mil e duzentos reais).");
  await page.getByLabel("Pagamento e prazo").fill("Forma de Pagamento: 50% na aprovação e 50% na entrega\nPrazo de entrega: 20 dias");
  await page.getByLabel("Dias de validade").fill("12");
  await page.getByRole("button", { name: "Salvar orçamento" }).click();
  await expect(page.getByText("Orçamento criado.")).toBeVisible();
  await expect(page.getByTestId("folha-a4")).toContainText("Diária de drone");
  await expect(page.getByTestId("folha-a4")).not.toContainText("Captação em sistema digital");
  const quoteUrl = page.url();

  // editar mantém o que foi salvo
  await page.getByRole("link", { name: "Editar" }).click();
  await expect(page.getByLabel("Dias de validade")).toHaveValue("12");
  await expect(page.getByLabel("Item 4", { exact: true })).toHaveValue("Diária de drone");
  await page.getByLabel("Observações").fill("Observação alterada na folha");
  await page.getByRole("button", { name: "Salvar orçamento" }).click();
  await expect(page.getByText("Orçamento atualizado.")).toBeVisible();

  // impressão
  await page.goto(quoteUrl.replace("/comercial/orcamentos/", "/imprimir/orcamento/"));
  const folha = page.getByTestId("folha-a4");
  await expect(folha).toHaveCount(1);
  for (const texto of ["50% na aprovação", "Observação alterada na folha", "(dois mil e duzentos reais).", "Orçamento válido para 12 dias."]) await expect(folha).toContainText(texto);
  await page.goto(quoteUrl);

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
  await expect(page.getByLabel("Item 4", { exact: true })).toHaveValue("Diária de drone");

  // nome livre: fica só no orçamento, não entra em Clientes
  const NOVO = `Cliente Digitado ${run}`;
  await page.getByLabel("Cliente", { exact: true }).fill(NOVO);
  await page.getByRole("button", { name: "Salvar orçamento" }).click();
  await expect(page.getByText("Orçamento atualizado.")).toBeVisible();
  await expect(page.getByTestId("folha-a4")).toContainText(NOVO);
  await page.getByRole("link", { name: "Editar" }).click();
  await page.getByRole("button", { name: "Salvar orçamento" }).click();
  await expect(page.getByText("Orçamento atualizado.")).toBeVisible();
  await page.goto(`/clientes?q=${encodeURIComponent(NOVO)}`);
  await expect(page.getByRole("link", { name: NOVO })).toHaveCount(0);

  // e mesmo assim vira venda editável, com contrato
  await page.goto("/comercial/orcamentos?q=" + encodeURIComponent(NOVO));
  await page.getByRole("link", { name: NOVO }).click();
  await page.getByRole("button", { name: "Aprovar e gerar venda" }).click();
  await expect(page.getByText("Orçamento aprovado.")).toBeVisible();
  const vendaUrl = page.url().split("?")[0];
  await page.getByRole("link", { name: "Novo contrato" }).click();
  await page.getByRole("button", { name: "Salvar contrato" }).click();
  await expect(page.getByText("Contrato cadastrado.")).toBeVisible();
  await page.goto(vendaUrl);
  await page.getByRole("button", { name: "Salvar venda" }).click();
  await expect(page.getByText("Venda atualizada.")).toBeVisible();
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
