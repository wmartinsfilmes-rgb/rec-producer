import { expect, test } from "@playwright/test";

// Roda só contra um servidor sem e-mail configurado e com banco vazio:
// E2E_NO_MAIL_URL=http://localhost:3001 E2E_SETUP_TOKEN=... npx playwright test e2e/sem-email.spec.ts
const BASE = process.env.E2E_NO_MAIL_URL;
const TOKEN = process.env.E2E_SETUP_TOKEN ?? "";
test.skip(!BASE, "precisa de E2E_NO_MAIL_URL");

const ADMIN = "dono@teste.local";
const PASS = "SenhaDoDono#2026";
const GUEST = "equipe@teste.local";

test("sem e-mail: instalação com senha, convite por link copiável e recuperação pelo administrador", async ({ page, browser }) => {
  await page.goto(`${BASE}/instalacao`);
  await page.getByLabel("Código de instalação").fill(TOKEN);
  await page.getByLabel("Nome completo").fill("Dono Teste");
  await page.getByLabel("E-mail").fill(ADMIN);
  await page.getByLabel("Senha", { exact: true }).fill(PASS);
  await page.getByLabel("Confirme a senha").fill("outra-senha-123");
  await page.getByRole("button", { name: "Criar administrador" }).click();
  await expect(page.getByText("As senhas não conferem.")).toBeVisible();
  await page.getByLabel("Confirme a senha").fill(PASS);
  await page.getByRole("button", { name: "Criar administrador" }).click();
  await expect(page.getByText(`Pronto. Entre com ${ADMIN}`)).toBeVisible();

  await page.goto(`${BASE}/entrar`);
  await page.getByLabel("E-mail").fill(ADMIN);
  await page.getByLabel("Senha").fill(PASS);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(`${BASE}/`);

  await page.goto(`${BASE}/configuracoes/usuarios/novo`);
  await page.getByLabel("Nome completo").fill("Equipe Teste");
  await page.getByLabel("E-mail").fill(GUEST);
  await page.getByLabel("Perfil").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Criar usuário" }).click();
  await expect(page.getByText("Usuário criado. Clique em “Gerar link de acesso”")).toBeVisible();
  await page.getByRole("button", { name: "Gerar link de acesso" }).click();
  const link = await page.getByLabel("Link de acesso").inputValue();
  expect(link).toContain("/redefinir-senha?token=");

  const ctx = await browser.newContext();
  const guest = await ctx.newPage();
  await guest.goto(link.replace(/^https?:\/\/[^/]+/, BASE!));
  await guest.getByLabel("Nova senha").fill("SenhaDaEquipe#2026");
  await guest.getByLabel("Confirmar senha").fill("SenhaDaEquipe#2026");
  await guest.getByRole("button").click();
  await guest.goto(`${BASE}/entrar`);
  await guest.getByLabel("E-mail").fill(GUEST);
  await guest.getByLabel("Senha").fill("SenhaDaEquipe#2026");
  await guest.getByRole("button", { name: "Entrar" }).click();
  await expect(guest).toHaveURL(`${BASE}/`);

  // link só funciona uma vez
  await guest.goto(link.replace(/^https?:\/\/[^/]+/, BASE!));
  await guest.getByLabel("Nova senha").fill("OutraSenha#2026x");
  await guest.getByLabel("Confirmar senha").fill("OutraSenha#2026x");
  await guest.getByRole("button").click();
  await expect(guest.locator("main [role=alert], [role=alert]").filter({ hasText: /inválido|expirado/i }).first()).toBeVisible();

  const anon = await (await browser.newContext()).newPage();
  await anon.goto(`${BASE}/esqueci-senha`);
  await expect(anon.getByText("Peça a um administrador do sistema um link de acesso.")).toBeVisible();
});
