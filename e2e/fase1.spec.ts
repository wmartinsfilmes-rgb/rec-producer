/**
 * Fluxo da Fase 1 de ponta a ponta. Requer:
 *  - servidor rodando com MAIL_TRANSPORT=console e saída gravada em E2E_SERVER_LOG
 *  - administrador criado com `pnpm criar-admin` (E2E_ADMIN_EMAIL)
 */
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const LOG = process.env.E2E_SERVER_LOG ?? "/tmp/next.log";
const ADMIN = process.env.E2E_ADMIN_EMAIL ?? "admin@teste.local";
const PASS = "SenhaDeTeste#2026";
const run = Date.now();
const INVITEE = `convidado.${run}@teste.local`;

function lastLinkFor(email: string) {
  const log = readFileSync(LOG, "utf8");
  const blocks = log.split("[e-mail de desenvolvimento]").filter((b) => b.includes(`Para: ${email}`));
  const m = blocks.at(-1)?.match(/https?:\/\/\S+reset-password\S+/);
  if (!m) throw new Error(`Nenhum link para ${email}`);
  return m[0];
}

async function definePassword(page: Page, email: string) {
  await expect.poll(() => { try { return lastLinkFor(email); } catch { return ""; } }).not.toBe("");
  await page.goto(lastLinkFor(email));
  await page.getByLabel("Nova senha").fill(PASS);
  await page.getByLabel("Confirmar senha").fill(PASS);
  await page.getByRole("button", { name: "Salvar senha" }).click();
  await expect(page).toHaveURL(/entrar\?senha=redefinida/);
}

async function login(page: Page, email: string, password = PASS) {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

test.describe.configure({ mode: "serial" });

test("rotas internas exigem login", async ({ page }) => {
  await page.goto("/configuracoes/usuarios");
  await expect(page).toHaveURL(/\/entrar\?voltar=/);
  const res = await page.request.get("/api/atividades/csv", { maxRedirects: 0 });
  expect(res.status()).toBe(307);
  expect(res.headers()["location"]).toContain("/entrar");
});

test("senha errada é recusada", async ({ page }) => {
  await login(page, ADMIN, "senha-errada-123");
  await expect(page.locator("main [role=alert]")).toContainText("incorretos");
});

test("administrador define senha pelo esqueci-senha e entra", async ({ page }) => {
  await page.goto("/esqueci-senha");
  await page.getByLabel("E-mail").fill(ADMIN);
  await page.getByRole("button", { name: "Enviar link" }).click();
  await expect(page.locator("main [role=alert]")).toContainText("Se o e-mail estiver cadastrado");
  await definePassword(page, ADMIN);
  await login(page, ADMIN);
  await expect(page).toHaveURL(/\/$/, { timeout: 15_000 });
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Olá");
});

test("cria perfil, convida usuário, restringe e desativa", async ({ page, browser }) => {
  await login(page, ADMIN);
  await expect(page).toHaveURL("/");

  // Perfil só com Dashboard
  await page.goto("/configuracoes/perfis/novo");
  await page.getByLabel("Nome do perfil").fill(`Produção ${run}`);
  await page.getByLabel("Dashboard: Ver").check();
  await page.getByRole("button", { name: "Salvar perfil" }).click();
  await expect(page.getByText("Perfil criado.")).toBeVisible();

  // Convite
  await page.goto("/configuracoes/usuarios/novo");
  await page.getByLabel("Nome completo").fill("Pessoa Convidada Teste");
  await page.getByLabel("E-mail").fill(INVITEE);
  await page.getByLabel("Perfil").selectOption({ label: `Produção ${run}` });
  await page.getByRole("button", { name: "Enviar convite" }).click();
  await expect(page.getByText(`Convite enviado para ${INVITEE}`)).toBeVisible();
  const userUrl = page.url();

  // E-mail duplicado é recusado
  await page.goto("/configuracoes/usuarios/novo");
  await page.getByLabel("Nome completo").fill("Outra Pessoa");
  await page.getByLabel("E-mail").fill(INVITEE);
  await page.getByLabel("Perfil").selectOption({ label: `Produção ${run}` });
  await page.getByRole("button", { name: "Enviar convite" }).click();
  await expect(page.getByText("Já existe um usuário com este e-mail.")).toBeVisible();
  await expect(page.getByLabel("Nome completo")).toHaveValue("Outra Pessoa"); // não apaga o que foi digitado

  // Convidado define senha, entra e não vê Configurações
  const ctx = await browser.newContext();
  const guest = await ctx.newPage();
  await definePassword(guest, INVITEE);
  await login(guest, INVITEE);
  await expect(guest).toHaveURL(/\/$/, { timeout: 15_000 });
  await expect(guest.getByRole("heading", { level: 1 })).toContainText("Olá, Pessoa");
  await expect(guest.getByRole("link", { name: "Usuários" })).toHaveCount(0);
  await guest.goto("/configuracoes/usuarios");
  await expect(guest).toHaveURL(/sem-permissao/);

  // Permissão individual: conceder ver Configurações
  await page.goto(userUrl);
  await page.getByLabel("Configurações: Ver").selectOption("allow");
  await page.getByRole("button", { name: "Salvar permissões" }).click();
  await expect(page.getByText("Permissões individuais salvas.")).toBeVisible();
  await guest.goto("/configuracoes/usuarios");
  await expect(guest.getByRole("heading", { name: "Usuários" })).toBeVisible();
  await expect(guest.getByRole("link", { name: "Convidar usuário" })).toHaveCount(0);

  // Filtro da lista
  await page.goto(`/configuracoes/usuarios?q=${encodeURIComponent(INVITEE)}`);
  await expect(page.locator("tbody tr")).toHaveCount(1);

  // Desativar derruba a sessão
  await page.goto(userUrl);
  await page.getByLabel("Status").selectOption("false");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByText("Alterações salvas.")).toBeVisible();
  await guest.goto("/");
  await expect(guest).toHaveURL(/entrar/);
  await login(guest, INVITEE);
  await expect(guest.locator("main [role=alert]")).toBeVisible();
  await ctx.close();

  // Perfil com usuário não pode ser excluído
  await page.goto("/configuracoes/perfis");
  await page.getByRole("link", { name: `Produção ${run}` }).click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Excluir perfil" }).click();
  await expect(page.getByText(/Troque o perfil deles antes de excluir/)).toBeVisible();

  // Registro de atividades e exportação
  await page.goto("/configuracoes/atividades?acao=invite");
  await expect(page.getByText(`Convidou Pessoa Convidada Teste (${INVITEE})`)).toBeVisible();
  const csv = await page.request.get("/api/atividades/csv?acao=invite");
  expect(csv.status()).toBe(200);
  expect(await csv.text()).toContain(INVITEE);
});

test("trocar a própria senha", async ({ page }) => {
  await login(page, ADMIN);
  await expect(page).toHaveURL("/");
  await page.goto("/configuracoes/meu-perfil");
  await page.getByLabel("Senha atual").fill("errada-errada-1");
  await page.getByLabel("Nova senha", { exact: true }).fill("OutraSenha#2026");
  await page.getByLabel("Confirmar nova senha").fill("OutraSenha#2026");
  await page.getByRole("button", { name: "Trocar senha" }).click();
  await expect(page.getByText("Senha atual incorreta.")).toBeVisible();
});

test("busca rápida com Ctrl+K", async ({ page }) => {
  await login(page, ADMIN);
  await expect(page).toHaveURL("/");
  await page.keyboard.press("Control+k");
  await page.getByPlaceholder("Digite o nome de uma tela…").fill("ativ");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/configuracoes\/atividades/);
});

test("menu no celular", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await login(page, ADMIN);
  await expect(page).toHaveURL("/");
  await page.getByRole("button", { name: "Abrir menu" }).click();
  await page.getByRole("link", { name: "Perfis e permissões" }).last().click();
  await expect(page.getByRole("heading", { name: "Perfis e permissões" })).toBeVisible();
  await ctx.close();
});
