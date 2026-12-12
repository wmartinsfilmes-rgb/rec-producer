import { expect, test } from "@playwright/test";
import { loginAdmin } from "./helpers";

// Somente dados fictícios.
test.describe.configure({ timeout: 120_000 });
test.use({ actionTimeout: 10_000 });

const run = Date.now();
const CLIENTE = `Cliente Email ${run} Ltda`;
const EMAIL = `contato${run}@exemplo.local`;

test.skip(process.env.E2E_EMAIL === "1", "com a conta configurada o envio é direto; ver email-conta.spec.ts");

test("e-mail: item no topo do menu, escreve com modelo e registra no histórico", async ({ page }) => {
  await loginAdmin(page);

  // logo abaixo do Dashboard no menu
  const items = page.locator("nav a[href^=\"/\"]:not([aria-label])");
  await expect(items.nth(0)).toHaveText(/Dashboard/);
  await expect(items.nth(1)).toHaveText(/E-mail/);

  await page.goto("/clientes/novo");
  await page.getByLabel("Razão social").fill(CLIENTE);
  await page.getByLabel("E-mail", { exact: true }).fill(EMAIL);
  await page.getByRole("button", { name: "Salvar cliente" }).click();
  await expect(page.getByText("Cliente cadastrado.")).toBeVisible();
  const clientUrl = page.url();

  await page.goto("/email");
  await expect(page.getByTestId("caixa-de-entrada")).toBeVisible();
  await page.getByRole("link", { name: "Escrever e-mail" }).click();
  await expect(page).toHaveURL("/email/novo");
  const btn = page.getByRole("button", { name: "Abrir no meu e-mail" });
  await expect(btn).toBeDisabled();
  await page.getByLabel("Para quem").selectOption({ label: `${CLIENTE} · ${EMAIL}` });
  await page.getByLabel("Assunto").fill(`Proposta ${run}`);
  await page.getByLabel("Mensagem").fill("Olá! Segue a proposta.");
  await btn.click();
  await expect(page.getByText("Registrado no histórico do cliente.")).toBeVisible();
  await page.goto("/email");
  await expect(page.getByText(`E-mail para ${EMAIL}: Proposta ${run}`).first()).toBeVisible();

  await page.goto(clientUrl);
  await expect(page.getByText(`E-mail para ${EMAIL}: Proposta ${run}`)).toBeVisible();
});
