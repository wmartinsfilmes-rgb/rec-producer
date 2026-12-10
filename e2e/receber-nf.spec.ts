import { expect, test } from "@playwright/test";
import { loginAdmin } from "./helpers";

// Somente dados fictícios.
test.describe.configure({ timeout: 90_000 });
test.use({ actionTimeout: 10_000 });

const JOB = `Vídeo NF ${Date.now()}`;

test("contas a receber: coluna NF (sim/não) e botão Gerar NF aguardando integração", async ({ page }) => {
  await loginAdmin(page);
  await page.goto("/financeiro/lancamentos/novo?competencia=2032-03");
  await page.getByLabel("Descrição").fill(JOB);
  await page.getByLabel("Valor (R$)").fill("900,00");
  await page.getByLabel("Vencimento").fill("2032-03-10");
  await page.getByRole("button", { name: /Salvar|Criar/ }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(JOB);

  await page.goto("/financeiro/a-receber");
  const row = page.locator(`tr[data-entry="${JOB}"]`);
  await expect(row.getByLabel("Tem NF?")).toHaveValue("");
  await expect(row.getByRole("button", { name: /Gerar NF/ })).toHaveCount(0);

  await row.getByLabel("Tem NF?").selectOption("sim");
  const gerar = row.getByRole("button", { name: /Gerar NF/ });
  await expect(gerar).toBeVisible();
  await expect(gerar).toBeDisabled();
  await page.reload();
  await expect(row.getByLabel("Tem NF?")).toHaveValue("sim");

  await row.getByLabel("Tem NF?").selectOption("nao");
  await expect(row.getByRole("button", { name: /Gerar NF/ })).toHaveCount(0);
});
