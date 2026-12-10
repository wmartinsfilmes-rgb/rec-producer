import { expect, test } from "@playwright/test";
import { loginAdmin } from "./helpers";

// Somente dados fictícios.
test.describe.configure({ timeout: 90_000 });
test.use({ actionTimeout: 10_000 });

const run = Date.now();

test("contas a receber: lança trabalho executado, precisa de NF e marca NF emitida", async ({ page }) => {
  await loginAdmin(page);
  await page.goto("/financeiro/a-receber");
  const form = page.getByTestId("novo-trabalho");
  await form.getByLabel("Trabalho executado").fill(`Edição de vídeo ${run}`);
  await form.getByLabel("Valor (R$)").fill("1.500,00");
  await form.getByLabel("Precisa de NF?").selectOption("sim");
  await form.getByRole("button", { name: "Lançar trabalho" }).click();
  await expect(form.getByText("Escolha o cliente ou digite quem vai pagar.")).toBeVisible();
  await form.getByLabel("Pagador (se não for cliente cadastrado)").fill("Pagador Exemplo");
  await form.getByRole("button", { name: "Lançar trabalho" }).click();
  await expect(form.getByText("Trabalho lançado em Contas a receber.")).toBeVisible();

  const row = page.locator(`tr[data-entry="Edição de vídeo ${run}"]`);
  await expect(row).toContainText("R$ 1.500,00");
  await expect(row.getByLabel("Precisa de NF?")).toHaveValue("sim");

  // filtro NF pendente mostra o trabalho
  await page.goto("/financeiro/a-receber?situacao=nf-pendente");
  await expect(row).toBeVisible();
  await page.goto("/financeiro/a-receber");

  await row.getByLabel("Número da NF").fill(`NF${run % 100000}`);
  await row.getByRole("button", { name: "Marcar emitida" }).click();
  await expect(row.getByText(`Emitida · nº NF${run % 100000}`)).toBeVisible();

  // com a NF emitida, não dá para dizer que não precisava
  await row.getByLabel("Precisa de NF?").selectOption("nao");
  await expect(row.getByText("A NF já está marcada como emitida. Desfaça isso antes.")).toBeVisible();

  page.once("dialog", (d) => d.accept());
  await row.getByRole("button", { name: "desfazer" }).click();
  await expect(row.getByRole("button", { name: "Marcar emitida" })).toBeVisible();
  await row.getByLabel("Precisa de NF?").selectOption("nao");
  await expect(row.getByText("Não precisa")).toBeVisible();
});
