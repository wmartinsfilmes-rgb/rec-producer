import { expect, test } from "@playwright/test";
import ExcelJS from "exceljs";
import { loginAdmin } from "./helpers";

// Somente dados fictícios. Anos distantes para não se misturar com lançamentos reais de teste.
test.describe.configure({ timeout: 90_000 });
test.use({ actionTimeout: 10_000 });

const run = Date.now();
const ACC = `Conta Teste ${run}`;
const JOB = `Trabalho Fictício ${run}`;

test("financeiro: contas, lançamento com parcelas, custo ligado, baixa, visão por ano/mês e exclusão", async ({ page }) => {
  await loginAdmin(page);

  // conta
  await page.goto("/financeiro/contas");
  await page.locator("#new-acc-name").fill(ACC);
  await page.getByRole("button", { name: "Adicionar conta" }).click();
  await expect(page.getByText("Conta salva.")).toBeVisible();
  await expect(page.getByText(ACC)).toBeVisible();

  // receita em 3 parcelas a partir de nov/2031 (atravessa o ano)
  await page.goto("/financeiro/lancamentos/novo?competencia=2031-11");
  await page.getByLabel("Descrição").fill(JOB);
  await page.getByLabel("Parcelas").fill("3");
  await expect(page.getByLabel("Valor de cada parcela (R$)")).toBeVisible();
  await page.getByLabel("Valor de cada parcela (R$)").fill("abc");
  await page.getByRole("button", { name: "Criar 3 parcelas" }).click();
  await expect(page.getByText("Informe um valor maior que zero.")).toBeVisible();
  await expect(page.getByLabel("Descrição")).toHaveValue(JOB);
  await page.getByLabel("Valor de cada parcela (R$)").fill("1.500,00");
  await page.getByLabel("Vencimento").fill("2031-11-10");
  await page.getByLabel("Conta / local de pagamento").selectOption({ label: ACC });
  await page.getByRole("button", { name: "Criar 3 parcelas" }).click();
  await expect(page.getByText("3 parcelas criadas, uma por mês.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${JOB} 1/3`);
  await expect(page.getByRole("link", { name: /3\/3 · jan\/2032/ })).toBeVisible();
  const entryUrl = page.url();

  // custo ligado ao trabalho
  await page.getByRole("link", { name: "Adicionar custo" }).click();
  await expect(page.getByText(`Custo ligado ao trabalho ${JOB} 1/3`)).toBeVisible();
  await page.getByLabel("Descrição").fill(`Freela edição ${run}`);
  await page.getByLabel("Valor (R$)").fill("400");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Lançamento criado.")).toBeVisible();

  // mês no formato da planilha
  await page.goto("/financeiro/2031/11");
  await expect(page.getByRole("heading", { name: "Novembro 2031" })).toBeVisible();
  await page.getByPlaceholder("Buscar descrição, cliente…").fill(String(run));
  await page.getByRole("button", { name: "Filtrar" }).click();
  const row = page.getByRole("row").filter({ hasText: `${JOB} 1/3` });
  await expect(row).toContainText("R$ 1.500,00");
  await expect(row).toContainText(`Freela edição ${run}`);
  await expect(row).toContainText("R$ 400,00");
  await expect(row).toContainText(ACC);
  await expect(page.getByRole("row").filter({ hasText: "Total filtrado" })).toContainText("R$ 1.100,00");

  // baixa rápida da receita (vencimento futuro, baixa hoje)
  await row.getByRole("button", { name: "Recebi hoje" }).click();
  await expect(row.getByText("Recebido")).toBeVisible();

  // ano: cards dos meses e navegação
  await page.goto("/financeiro/2032");
  await expect(page.getByRole("heading", { name: "Financeiro 2032" })).toBeVisible();
  await page.getByRole("link", { name: /Janeiro/ }).click();
  await expect(page).toHaveURL("/financeiro/2032/1");
  await expect(page.getByRole("link", { name: `${JOB} 3/3` })).toBeVisible();

  // contas a receber mostra a parcela em aberto
  await page.goto(`/financeiro/a-receber?q=${run}`);
  await expect(page.getByRole("link", { name: `${JOB} 2/3` })).toBeVisible();
  await expect(page.getByRole("link", { name: `${JOB} 1/3` })).toHaveCount(0);

  // CSV
  const csv = await page.request.get("/api/financeiro/csv?ano=2031&mes=11");
  expect(csv.status()).toBe(200);
  expect(await csv.text()).toContain(`${JOB} 1/3`);

  // excluir a parcela 2 e as próximas
  await page.getByRole("link", { name: `${JOB} 2/3` }).click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Excluir esta e as próximas" }).click();
  await expect(page).toHaveURL("/financeiro/2031/12");
  await page.goto(`/financeiro/a-receber?q=${run}`);
  await expect(page.getByText("Nada com esses filtros.")).toBeVisible();

  // a 1ª parcela continua recebida
  await page.goto(entryUrl);
  await expect(page.getByRole("button", { name: "Desfazer baixa" })).toBeVisible();

  // conta com lançamentos não oferece exclusão
  await page.goto("/financeiro/contas");
  const accItem = page.locator("li").filter({ has: page.locator("summary", { hasText: ACC }) });
  await accItem.locator("summary").click();
  await expect(accItem.getByRole("button", { name: "Salvar conta" })).toBeVisible();
  await expect(accItem.getByRole("button", { name: "Excluir conta" })).toHaveCount(0);
});

test("financeiro: importação da planilha com conferência, confirmação e desfazer", async ({ page }) => {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Março 2024");
  ws.getCell("B1").value = "REC Producer";
  ws.getCell("B3").value = new Date(Date.UTC(2024, 2, 1));
  ws.addRow([]);
  ws.getRow(4).values = ["Data", "cliente:", "receita:", "despesas:", "saída:", "local de pg", "nf"];
  ws.getRow(5).values = [new Date(Date.UTC(2024, 2, 5)), `Cliente Importado ${run}`, 2000, "Drone", 300, "C6", "SIM"];
  ws.getRow(6).values = [new Date(Date.UTC(2024, 1, 20)), `Outro Importado ${run} 1/2`, 1000, null, null, "pix/c6", "NÃO"];
  ws.getRow(7).values = [null, "Total Fat", 3000, "Total Cust", 300];
  const file = Buffer.from(await wb.xlsx.writeBuffer());

  await loginAdmin(page);
  await page.getByRole("link", { name: "Importar planilha" }).click();
  await page.getByLabel("Planilha de controle (.xlsx)").setInputFiles({ name: `teste-${run}.xlsx`, mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: file });
  await page.getByRole("button", { name: "Ler planilha e conferir" }).click();
  await expect(page.getByText("2 linhas, que viram 2 receitas e 1 custos ligados")).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "Março" })).toContainText("R$ 2.700,00");
  await page.getByText("1 linha(s) com observação").click();
  await expect(page.getByText("Data de outro mês, ajustada para o mês da aba")).toBeVisible();
  await page.getByRole("button", { name: "Confirmar e importar 2 linhas" }).click();
  await expect(page.getByText("Importação concluída: 3 lançamentos criados.")).toBeVisible();

  // aparece no mês com a data ajustada (20/03) e como recebido
  await page.goto(`/financeiro/2024/3?q=${run}`);
  const r = page.getByRole("row").filter({ hasText: `Outro Importado ${run}` });
  await expect(r).toContainText("20/03/2024");
  await expect(r).toContainText("Recebido");
  await expect(page.getByRole("row").filter({ hasText: `Cliente Importado ${run}` })).toContainText(`Drone (Cliente Importado ${run})`);

  // desfazer
  await page.goto("/financeiro/importar");
  const batch = page.getByRole("listitem").filter({ hasText: `teste-${run}.xlsx` });
  page.once("dialog", (d) => d.accept());
  await batch.getByRole("button", { name: "Desfazer importação" }).click();
  await expect(batch.getByText(/Desfeita em/)).toBeVisible();
  await page.goto(`/financeiro/2024/3?q=${run}`);
  await expect(page.getByText("Nenhum lançamento com esses filtros.")).toBeVisible();
});
