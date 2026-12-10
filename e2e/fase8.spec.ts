import { expect, test } from "@playwright/test";
import { loginAdmin } from "./helpers";

// Somente dados fictícios.
test.describe.configure({ timeout: 120_000 });
test.use({ actionTimeout: 10_000 });

const run = Date.now();
const CLIENTE = `Cliente Marketing ${run} Ltda`;

function todayBR() {
  return new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
}

test("marketing: menu destacado, post no calendário, WhatsApp com modelo e campanha Meta", async ({ page, context }) => {
  // nunca abre o WhatsApp de verdade: o pedido é interceptado e só conferimos o endereço
  await context.route(/wa\.me/, (r) => r.abort());
  await loginAdmin(page);
  const today = todayBR();

  // menu: grupo Marketing destacado com os 5 itens
  const group = page.locator('[data-nav-group="destaque"]').first();
  await expect(group).toBeVisible();
  for (const name of ["Visão geral", "Calendário de postagens", "Instagram", "WhatsApp", "Meta Business"]) {
    await expect(group.getByRole("link", { name })).toBeVisible();
  }

  // cliente com WhatsApp (fictício)
  await page.goto("/clientes/novo");
  await page.getByLabel("Razão social").fill(CLIENTE);
  await page.getByLabel("WhatsApp").fill("(43) 90000-0000");
  await page.getByRole("button", { name: "Salvar cliente" }).click();
  await expect(page.getByText("Cliente cadastrado.")).toBeVisible();
  const clientUrl = page.url();

  // post: agendado sem data dá erro; com data aparece no calendário
  await page.goto("/marketing/instagram/novo");
  await page.getByLabel("Título do post").fill(`Post teste ${run}`);
  await page.getByLabel("Etapa").selectOption({ label: "Agendado" });
  await page.getByRole("button", { name: "Salvar post" }).click();
  await expect(page.getByText("Informe a data para posts agendados ou publicados.")).toBeVisible();
  await page.getByLabel("Data e hora da postagem").fill(`${today}T18:30`);
  await page.getByRole("button", { name: "Salvar post" }).click();
  await expect(page).toHaveURL(/\/marketing\/instagram$/);
  await page.getByRole("link", { name: `Post teste ${run}` }).click();
  await page.getByRole("button", { name: "Marcar como publicado" }).click();
  await expect(page.getByText("Publicado").first()).toBeVisible();

  await page.goto("/marketing/calendario");
  await expect(page.locator(`[data-day="${today}"]`).getByText(`Post teste ${run}`)).toBeVisible();

  // WhatsApp: modelo, preenchimento com {nome}, abre wa.me e registra no histórico
  await page.goto("/marketing/whatsapp");
  await page.getByLabel("Nome do modelo").fill(`Modelo ${run}`);
  await page.locator("#tpl-body-new").fill("Olá, {nome}! Mensagem de teste.");
  await page.getByRole("button", { name: "Adicionar modelo" }).click();
  await expect(page.locator(`[data-template="Modelo ${run}"]`)).toBeVisible();

  await page.getByLabel("Para quem").selectOption({ label: `${CLIENTE} · (43) 90000-0000` });
  await page.getByLabel("Usar modelo").selectOption({ label: `Modelo ${run}` });
  await expect(page.locator("#wa-text")).toHaveValue(`Olá, ${CLIENTE}! Mensagem de teste.`);
  // a aba do WhatsApp é bloqueada aqui; só conferimos o endereço pedido
  const req = context.waitForEvent("request", (r) => r.url().includes("wa.me/"));
  await page.getByRole("button", { name: "Abrir no WhatsApp" }).click();
  expect((await req).url()).toContain("wa.me/5543900000000?text=");
  for (const p of context.pages()) if (p !== page) await p.close();
  await expect(page.getByText("Registrado no histórico do cliente.")).toBeVisible();
  await page.goto(clientUrl);
  await expect(page.getByText("Mensagem enviada pelo WhatsApp").first()).toBeVisible();

  // Meta: campanha com custo por resultado
  await page.goto("/marketing/meta/novo");
  await page.getByLabel("Nome da campanha").fill(`Campanha ${run}`);
  await page.getByLabel("Objetivo").selectOption({ label: "Mensagens no WhatsApp" });
  await page.getByLabel("Situação").selectOption({ label: "Ativa" });
  await page.getByLabel("Início").fill(today);
  await page.getByLabel("Valor gasto (R$)").fill("100,00");
  await page.getByLabel("Resultados").fill("8");
  await page.getByRole("button", { name: "Salvar campanha" }).click();
  await expect(page).toHaveURL(/\/marketing\/meta$/);
  const row = page.getByRole("row", { name: new RegExp(`Campanha ${run}`) });
  await expect(row).toContainText("R$ 12,50");
});

test("agenda: compromisso de hoje aparece na agenda e na Agenda do dia do Dashboard", async ({ page }) => {
  await loginAdmin(page);
  const today = todayBR();
  await page.getByRole("link", { name: "Agenda", exact: true }).click();
  await page.getByRole("link", { name: "Novo compromisso" }).click();
  await page.getByLabel("Título").fill(`Gravação ${run}`);
  await page.getByLabel("Tipo").selectOption({ label: "Gravação" });
  await page.getByLabel("Data").fill(today);
  await page.getByLabel("Início").fill("23:00");
  await page.getByLabel("Término").fill("22:00");
  await page.getByRole("button", { name: "Salvar compromisso" }).click();
  await expect(page.getByText("O término precisa ser depois do início.")).toBeVisible();
  await page.getByLabel("Término").fill("23:30");
  await page.getByRole("button", { name: "Salvar compromisso" }).click();
  await expect(page).toHaveURL(new RegExp(`/agenda\\?mes=.*dia=${today}`));
  await expect(page.locator(`[data-day="${today}"]`).getByText(`Gravação ${run}`)).toBeVisible();

  await page.goto("/");
  const block = page.getByTestId("agenda-do-dia");
  await expect(block.getByText(`Gravação ${run}`)).toBeVisible();
  await expect(block.getByText("23:00")).toBeVisible();

  await block.getByText(`Gravação ${run}`).click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Excluir compromisso" }).click();
  await expect(page).toHaveURL(/\/agenda$/);
});
