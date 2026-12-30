import "dotenv/config";
import { randomUUID } from "node:crypto";
import http from "node:http";
import { expect, test, type Page } from "@playwright/test";
import pg from "pg";
import { loginAdmin } from "./helpers";

// Servidor com ZERNIO_API_URL=http://127.0.0.1:4011/api/v1 (Zernio simulado abaixo).
async function sql(q: string, v: unknown[] = []) {
  const c = new pg.Client({ connectionString: process.env.DATABASE_URL?.replace(/\?.*$/, "") });
  await c.connect();
  try { return await c.query(q, v); } finally { await c.end(); }
}
const limpar = () => sql(`DELETE FROM diagnosticos WHERE nome LIKE 'Pessoa E2E%'`);
let zernio: http.Server;
test.beforeAll(async () => {
  zernio = http.createServer((req, res) => {
    const send = (status: number, body: unknown) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
    const url = new URL(req.url!, "http://x");
    if (url.pathname === "/api/v1/accounts") return send(200, { accounts: [{ _id: "acc_dg", platform: "instagram", username: "loja.dg", platformUserId: "ig_dg", isActive: true, followersCount: 10, metadata: { loginMethod: "facebook_login" } }] });
    if (url.pathname.endsWith("/posts")) return send(200, { posts: [] });
    if (url.pathname.endsWith("/instagram/business-discovery") && url.searchParams.get("username") === "cafe.exemplo") {
      const m = (id: string, caption: string, viewCount: number, likeCount: number, commentsCount: number, mediaType = "VIDEO") => ({ id, permalink: `https://www.instagram.com/reel/${id}/`, caption, mediaType, viewCount, likeCount, commentsCount, timestamp: new Date().toISOString() });
      return send(200, { profile: { username: "cafe.exemplo", name: "Café Exemplo", biography: "Café especial torrado toda semana.\nPara quem ama café de verdade.", website: "https://exemplo.com", followersCount: 4200, mediaCount: 318 },
        media: [m("dg1", "Como a gente escolhe o grão da semana", 1900, 96, 14), m("dgfoto", "Foto da loja", 0, 40, 2, "IMAGE"), m("dg2", "Três erros que deixam o seu café amargo. Comente CAFÉ e receba o guia.", 9300, 410, 87), m("dg3", "Um dia na torrefação", 1100, 51, 3)] });
    }
    send(404, { error: "user not found" });
  });
  await new Promise<void>((r) => zernio.listen(4011, "127.0.0.1", r));
});
test.afterAll(async () => { await limpar(); await new Promise((r) => zernio.close(r)); });
test.beforeEach(limpar);

const PRINTS = process.env.E2E_PRINTS;
async function comecar(page: Page, nome: string, arroba: string) {
  await page.getByLabel("Seu nome").fill(nome);
  await page.keyboard.press("Enter");
  await page.getByLabel("WhatsApp com DDD").fill("123");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Confira o número")).toBeVisible();
  await page.getByLabel("WhatsApp com DDD").fill("(11) 98888-7777");
  await page.keyboard.press("Enter");
  await page.getByLabel("Seu e-mail").fill("pessoa@exemplo.com");
  await page.keyboard.press("Enter");
  await page.getByLabel("@ do Instagram").fill(arroba);
  await page.keyboard.press("Enter");
}

test("diagnóstico: lê o perfil, dá nota ao reel e aparece na lista", async ({ page }) => {
  await loginAdmin(page);
  await sql(`DELETE FROM instagram_accounts`);
  await page.goto("/marketing/instagram/perfis");
  await page.getByLabel("Cliente").fill("e2e diagnostico");
  await page.getByLabel("Chave de API do Zernio").fill("sk_teste_dg_0123456789");
  await page.getByRole("button", { name: "Cadastrar perfil" }).click();
  await expect(page.getByText("Perfil @loja.dg cadastrado.")).toBeVisible();

  await page.context().clearCookies(); // daqui em diante, sem login
  await page.goto("/diagnostico?utm_source=ig&utm_campaign=bio");
  await expect(page).toHaveTitle("Diagnóstico de perfil");
  expect(await page.locator("body").innerText()).not.toMatch(/\bREC\b/);
  await comecar(page, "Pessoa E2E Lima", "@cafe.exemplo");
  await expect(page.getByText("Achei. É este?")).toBeVisible();
  await expect(page.getByText("4,2 mil seguidores")).toBeVisible();
  if (PRINTS) { await page.waitForTimeout(500); await page.screenshot({ path: `${PRINTS}/1-perfil-encontrado.png` }); }
  await page.getByRole("button", { name: "Sim, é esse" }).click();
  const reels = page.getByRole("list", { name: "Últimos reels" }).getByRole("listitem");
  await expect(reels).toHaveCount(3); // foto não entra
  if (PRINTS) { await page.waitForTimeout(500); await page.screenshot({ path: `${PRINTS}/2-escolher-reel.png` }); }
  await reels.filter({ hasText: "Como a gente" }).getByRole("button").click();
  await page.getByRole("button", { name: "Corrigir a resposta anterior" }).click();
  await reels.filter({ hasText: "Três erros" }).getByRole("button").click();
  await page.getByRole("button", { name: "Restaurante e comida" }).click();
  const notas = page.getByTestId("notas");
  await expect(notas).toContainText("9 de 10");
  await expect(notas).toContainText("Notas estimadas pelos números públicos");
  if (PRINTS) { await page.waitForTimeout(500); await page.screenshot({ path: `${PRINTS}/3-notas.png` }); }
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByRole("button", { name: "Editar os vídeos" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Corrigir a resposta anterior" })).toHaveCount(0);
  await page.getByRole("button", { name: "Editar os vídeos" }).click();
  await page.getByRole("button", { name: "Manter a frequência" }).click();
  for (const n of ["Saber o que gravar", "Escrever o roteiro", "Falar para a câmera"]) await page.getByRole("button", { name: n }).click(); // sem limite
  await page.getByRole("button", { name: "Continuar" }).click();

  // o último envio falha uma vez: nada se perde e dá para tentar de novo
  await page.getByRole("button", { name: "De R$ 10 mil a R$ 20 mil" }).waitFor();
  await page.route("**/api/diagnostico", (r) => r.fulfill({ status: 503, body: "erro" }), { times: 1 });
  await page.getByRole("button", { name: "De R$ 10 mil a R$ 20 mil" }).click();
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page.getByTestId("fechamento")).toContainText("(11) 98888-7777");
  await expect(page.getByTestId("fechamento")).toContainText("Eu cuido de toda a edição e entrego seus vídeos prontos para publicar.");
  await expect(page.getByTestId("fechamento").getByRole("listitem")).toHaveCount(5);
  if (PRINTS) { await page.waitForTimeout(500); await page.screenshot({ path: `${PRINTS}/4-fechamento.png` }); }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);

  await loginAdmin(page);
  await page.goto("/marketing/diagnosticos");
  const item = page.getByTestId("diagnostico").filter({ hasText: "Pessoa E2E Lima" });
  await expect(item).toHaveCount(1);
  await expect(item).toContainText("Alto potencial");
  await expect(item).toContainText("veio de ig · bio");
  await item.getByText("Ver respostas e análise").click();
  await expect(item).toContainText("De 1 mil a 5 mil");
  await expect(item).toContainText("1 de 1 legenda pede uma ação");
  await expect(item.getByRole("link", { name: "Três erros" })).toHaveAttribute("href", "https://www.instagram.com/reel/dg2/");
  await expect(item.getByRole("link", { name: "Chamar no WhatsApp" })).toHaveAttribute("href", /^https:\/\/wa\.me\/5511988887777\?/);
  if (PRINTS) await page.screenshot({ path: `${PRINTS}/5-lista-no-sistema.png` });
  // fica nas urgências do Dashboard até marcar "Já falei"
  const urgente = page.getByTestId("urgencias").getByRole("link", { name: /Contato do diagnóstico: Pessoa E2E Lima/ });
  await page.goto("/");
  await expect(urgente).toContainText("(11) 98888-7777 · @cafe.exemplo");
  if (PRINTS) await page.getByTestId("urgencias").screenshot({ path: `${PRINTS}/6-urgencias.png` });
  await urgente.click();
  await expect(page).toHaveURL(/\/marketing\/diagnosticos#/);
  await item.getByRole("button", { name: "Já falei" }).click();
  await expect(item.getByRole("button", { name: "Desfazer" })).toBeVisible();
  await page.goto("/");
  await expect(page.getByTestId("urgencias")).toBeVisible();
  await expect(urgente).toHaveCount(0);
  await page.goto("/marketing/diagnosticos");
  page.once("dialog", (d) => d.accept());
  await item.getByRole("button", { name: "Excluir" }).click();
  await expect(item).toHaveCount(0);
});

test("diagnóstico: perfil que o Instagram não mostra segue sem a leitura, e quem para no meio fica guardado", async ({ page }) => {
  await page.goto("/diagnostico");
  await comecar(page, "pessoa E2E privada", "perfil.fechado");
  await expect(page.getByText("Não consegui abrir esse perfil")).toBeVisible();
  await page.getByRole("button", { name: "Até 1 mil" }).click();
  await page.getByRole("button", { name: "Moda" }).click();
  await expect(page.getByTestId("notas")).toHaveCount(0);
  await page.getByRole("button", { name: "Falar para a câmera" }).waitFor();
  await expect.poll(async () => (await sql(`SELECT etapa, seguidores, nicho, "concluidoEm" FROM diagnosticos WHERE nome = 'Pessoa E2E Privada'`)).rows).toEqual([{ etapa: 6, seguidores: "ate-1k", nicho: "moda", concluidoEm: null }]);
});

test("diagnóstico: as rotas recusam dado inválido, ignoram robô e limitam as consultas", async ({ request }) => {
  const ref = randomUUID();
  const respostas = { nome: "Pessoa E2E Rota", whatsapp: "11988887777" };
  const linhas = async () => (await sql(`SELECT nome, consultas FROM diagnosticos WHERE ref = $1`, [ref])).rows;
  const envia = (data: unknown, rota = "") => request.post(`/api/diagnostico${rota}`, { data });
  expect((await envia({ ref: "x", respostas })).status()).toBe(400);
  expect((await envia({ ref, respostas: { ...respostas, renda: "x" } })).status()).toBe(400);
  expect((await envia({ ref, respostas, site: "spam" })).ok()).toBe(true);
  // sem conversa aberta não há consulta ao Instagram
  expect(await (await envia({ ref, username: "cafe.exemplo" }, "/perfil")).json()).toEqual({ perfil: null });
  expect(await linhas()).toEqual([]);
  for (let i = 0; i < 2; i++) expect((await envia({ ref, respostas })).ok()).toBe(true);
  for (let i = 0; i < 7; i++) await envia({ ref, username: "nao.existe" }, "/perfil");
  expect(await linhas()).toEqual([{ nome: "Pessoa E2E Rota", consultas: 5 }]);
  expect(await (await envia({ ref }, "/analise")).json()).toEqual({ analise: null });
});

// IA SIMULADA: servidor com ANTHROPIC_API_KEY=chave-de-teste ANTHROPIC_BASE_URL=http://127.0.0.1:4014 e E2E_IA=1.
test("diagnóstico: com a IA, mostra só a explicação do gancho e usa a IA uma vez por conversa", async ({ request }) => {
  test.skip(process.env.E2E_IA !== "1", "rode com E2E_IA=1 e a IA simulada");
  let chamadas = 0, pedido = "";
  const ia = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      chamadas++;
      pedido = JSON.parse(raw).messages[0].content.at(-1).text;
      const texto = JSON.stringify({ gancho: { nota: 4, texto: "texto do gancho" }, conteudo: { nota: 6, texto: "texto do conteúdo" }, chamada: { nota: 8, texto: "texto da chamada" } });
      res.writeHead(200, { "content-type": "text/event-stream" });
      const ev = (type: string, data: object) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
      ev("message_start", { message: { id: "msg_teste", type: "message", role: "assistant", model: "claude-opus-5-5", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 0 } } });
      ev("content_block_start", { index: 0, content_block: { type: "text", text: "" } });
      ev("content_block_delta", { index: 0, delta: { type: "text_delta", text: texto } });
      ev("content_block_stop", { index: 0 });
      ev("message_delta", { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 50 } });
      ev("message_stop", {});
      res.end();
    });
  });
  await new Promise<void>((r) => ia.listen(4014, "127.0.0.1", r));
  try {
    const ref = randomUUID();
    const envia = (data: object, rota = "") => request.post(`/api/diagnostico${rota}`, { data: { ref, ...data } });
    const respostas = { nome: "Pessoa E2E IA", whatsapp: "11988887777", email: "pessoa@exemplo.com", instagram: "cafe.exemplo" };
    await envia({ respostas });
    expect((await (await envia({ username: "cafe.exemplo" }, "/perfil")).json()).perfil.reels).toHaveLength(3);
    await envia({ respostas: { ...respostas, reel: "dg2", nicho: "comida" } });
    for (let i = 0; i < 2; i++) expect(await (await envia({}, "/analise")).json()).toEqual({ analise: { fonte: "ia", notas: { gancho: 4, conteudo: 6, chamada: 8 }, gancho: "texto do gancho" } });
    expect(chamadas).toBe(1);
    expect(pedido).toContain("Três erros que deixam o seu café amargo");
    expect((await sql(`SELECT analise->'pilares'->'chamada'->>'texto' AS t FROM diagnosticos WHERE ref = $1`, [ref])).rows).toEqual([{ t: "texto da chamada" }]);
  } finally {
    await new Promise((r) => ia.close(r));
  }
});
