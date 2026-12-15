import "dotenv/config";
import { createCipheriv, createHash, randomBytes } from "node:crypto";
import http from "node:http";
import { expect, test } from "@playwright/test";
import pg from "pg";
import { loginAdmin } from "./helpers";

test.describe.configure({ timeout: 90_000 });

async function sql(q: string, params: unknown[] = []) {
  const c = new pg.Client({ connectionString: process.env.DATABASE_URL?.replace(/\?.*$/, "") });
  await c.connect();
  try { return await c.query(q, params); } finally { await c.end(); }
}

async function limpar() {
  await sql(`DELETE FROM bios_instagram WHERE "accountId" = 'e2e_bp_conta'`);
  await sql(`DELETE FROM perfis_conteudo WHERE "clientId" = 'e2e_bp_cli'`);
  await sql(`DELETE FROM instagram_accounts WHERE id = 'e2e_bp_conta'`);
  await sql(`DELETE FROM clients WHERE id = 'e2e_bp_cli'`);
}

async function criar() {
  await limpar();
  await sql(`INSERT INTO clients (id, name, "tradeName", active, "createdAt", "updatedAt") VALUES ('e2e_bp_cli', 'Doceria Bio Ltda', 'Doceria Bio', true, now(), now())`);
  await sql(`INSERT INTO instagram_accounts (id, "igUserId", "clientId", username, name, biography, website, fonte, "tokenEnc", "tokenExpiresAt", "createdAt", "updatedAt")
    VALUES ('e2e_bp_conta', 'ig_bp_1', 'e2e_bp_cli', 'doceria.bio', 'Doceria', E'Amante de doces 🍰🍫🍬\\nGratidão #doces', NULL, 'zernio', 'x', now() + interval '1 year', now() - interval '10 years', now())`);
  await sql(`INSERT INTO perfis_conteudo (id, "clientId", niche, audience, "createdAt", "updatedAt") VALUES ('e2e_bp_perfil', 'e2e_bp_cli', 'Doceria artesanal', 'Famílias do bairro', now(), now())`);
}

/** IA SIMULADA (formato da API do Claude, em streaming) que devolve 3 opções de bio. */
async function iaSimulada() {
  const prompts: string[] = [];
  const opcoes = { opcoes: [1, 2, 3].map((i) => ({ nome: `Doceria Bio · Opção ${i}`, linhas: [`🍰 Doceria artesanal para festas ${i}`, "Feito no dia", "👇 Peça pelo WhatsApp"] })) };
  const server = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      const body = JSON.parse(raw);
      const blocks = body.messages[0].content as { text?: string }[];
      prompts.push(blocks[blocks.length - 1].text!);
      res.writeHead(200, { "content-type": "text/event-stream" });
      const ev = (type: string, data: object) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
      ev("message_start", { message: { id: "msg_teste", type: "message", role: "assistant", model: "claude-opus-5-5", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 0 } } });
      ev("content_block_start", { index: 0, content_block: { type: "text", text: "" } });
      ev("content_block_delta", { index: 0, delta: { type: "text_delta", text: JSON.stringify(opcoes) } });
      ev("content_block_stop", { index: 0 });
      ev("message_delta", { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 50 } });
      ev("message_stop", {});
      res.end();
    });
  });
  await new Promise<void>((r) => server.listen(4014, "127.0.0.1", r));
  return { server, prompts };
}

test("BioPower: monta uma bio nova, salva e exclui", async ({ page }) => {
  await criar();
  try {
    await loginAdmin(page);
    await page.goto("/marketing/metodo-rec");
    await page.getByRole("link", { name: "BioPower" }).click();
    await expect(page).toHaveURL(/\/marketing\/metodo-rec\/biopower/);
    await page.getByTestId("perfil-picker").selectOption({ label: "@doceria.bio · Doceria Bio" });
    await expect(page.getByTestId("perfil-picker")).toHaveValue("e2e_bp_conta");

    // o quadro "Bio atual no Instagram" saiu (pedido do Wellington): a bio de um perfil se vê pela consulta do link
    await expect(page.getByText("Bio atual no Instagram")).toHaveCount(0);

    await page.getByLabel("Nome (campo Nome do Instagram)").fill("Doceria Bio · Doceria Artesanal");
    await page.getByLabel(/Linha 1/).fill("🍰 Doceria artesanal para festas em família");
    await page.getByLabel(/Linha 2/).fill("Receitas da avó, feitas no dia");
    await page.getByLabel(/Linha 3/).fill("👇 Peça seu bolo pelo WhatsApp");
    await page.getByLabel("Link da bio").fill("https://wa.me/5500000000000");
    await expect(page.getByTestId("nota").first()).toHaveText("100/100");
    await expect(page.getByTestId("previa").first()).toContainText("Receitas da avó");

    await page.getByRole("button", { name: "Salvar bio" }).click();
    await expect(page.getByText("Bio salva.")).toBeVisible();
    const lista = page.getByRole("list", { name: "Bios salvas" });
    await expect(lista).toContainText("Peça seu bolo pelo WhatsApp");
    const r = await sql(`SELECT nome, bio, link, nota FROM bios_instagram WHERE "accountId" = 'e2e_bp_conta' AND "deletedAt" IS NULL`);
    expect(r.rows).toEqual([{ nome: "Doceria Bio · Doceria Artesanal", bio: "🍰 Doceria artesanal para festas em família\nReceitas da avó, feitas no dia\n👇 Peça seu bolo pelo WhatsApp", link: "https://wa.me/5500000000000", nota: 100 }]);

    page.once("dialog", (d) => d.accept());
    await lista.getByRole("button", { name: "Excluir bio" }).click();
    await expect(page.getByRole("list", { name: "Bios salvas" })).toHaveCount(0);
    const del = await sql(`SELECT count(*)::int n FROM bios_instagram WHERE "accountId" = 'e2e_bp_conta' AND "deletedAt" IS NOT NULL`);
    expect(del.rows[0].n).toBe(1); // exclusão guarda o registro
  } finally {
    await limpar();
  }
});

// IA SIMULADA: servidor com ANTHROPIC_API_KEY=chave-de-teste ANTHROPIC_BASE_URL=http://127.0.0.1:4014 e E2E_IA=1.
test("BioPower: gera 3 opções com IA e usa uma", async ({ page }) => {
  test.skip(process.env.E2E_IA !== "1", "rode com E2E_IA=1 e a IA simulada");
  await criar();
  const { server, prompts } = await iaSimulada();
  try {
    await loginAdmin(page);
    await page.goto("/marketing/metodo-rec/biopower?perfil=e2e_bp_conta");
    await page.getByRole("button", { name: "Gerar 3 opções com IA" }).click();
    await expect(page.getByTestId("opcao")).toHaveCount(3);
    expect(prompts[0]).toContain("Nicho: Doceria artesanal");
    expect(prompts[0]).toContain("@doceria.bio");
    await page.getByTestId("opcao").nth(1).getByRole("button", { name: "Usar esta" }).click();
    await expect(page.getByLabel("Nome (campo Nome do Instagram)")).toHaveValue("Doceria Bio · Opção 2");
    await expect(page.getByLabel(/Linha 1/)).toHaveValue("🍰 Doceria artesanal para festas 2");
  } finally {
    server.close();
    await limpar();
  }
});

/** Mesma cifra de src/lib/instagram.ts (chave do Zernio guardada na conta). */
function cifrar(token: string) {
  const key = createHash("sha256").update(`instagram:${process.env.BETTER_AUTH_SECRET}`).digest();
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([c.update(token, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64")).join(".");
}

// Zernio SIMULADO: servidor com ZERNIO_API_URL=http://127.0.0.1:4015/api/v1 e E2E_IA=1.
test("BioPower: analisa a bio de qualquer perfil pelo link, com a chave de um perfil cadastrado", async ({ page }) => {
  test.skip(process.env.E2E_IA !== "1", "rode com E2E_IA=1 e o Zernio simulado");
  await sql(`DELETE FROM instagram_accounts WHERE id = 'e2e_bp_zern'`);
  await sql(`INSERT INTO instagram_accounts (id, "igUserId", username, fonte, "zernioAccountId", "tokenEnc", "tokenExpiresAt", "createdAt", "updatedAt")
    VALUES ('e2e_bp_zern', 'ig_bp_z', 'produtora.bp', 'zernio', 'conta-ig-teste', $1, now() + interval '1 year', now(), now())`, [cifrar("chave-da-conta")]);
  const pedidos: { url: string; auth?: string }[] = [];
  const zernio = http.createServer((req, res) => {
    pedidos.push({ url: decodeURIComponent(req.url!), auth: req.headers.authorization });
    res.writeHead(200, { "content-type": "application/json" });
    if (req.url!.startsWith("/api/v1/accounts?") || req.url === "/api/v1/accounts")
      return res.end(JSON.stringify({ accounts: [{ _id: "conta-ig-teste", platform: "instagram", username: "produtora.bp", metadata: { loginMethod: "facebook_login" } }] }));
    res.end(JSON.stringify({ profile: { username: "padaria.ficticia", name: "Padaria Fictícia", biography: "Amante de pães 🍞🥐🥖\n#padaria", website: null }, media: [] }));
  });
  await new Promise<void>((r) => zernio.listen(4015, "127.0.0.1", r));
  const { server: ia, prompts } = await iaSimulada();
  try {
    await loginAdmin(page);
    await page.goto("/marketing/metodo-rec/biopower?perfil=e2e_bp_zern");
    await expect(page.getByText(/Cole a bio/)).toHaveCount(0);
    await page.getByLabel("Link ou @ do Instagram").fill("https://www.instagram.com/padaria.ficticia/");
    await page.getByRole("button", { name: "Analisar" }).click();
    const a = page.getByTestId("analise");
    await expect(a).toContainText("Avaliação de @padaria.ficticia");
    await expect(a).toContainText("Amante de pães");
    await expect(a).toContainText("Sem hashtags");
    const busca = pedidos.find((p) => p.url.includes("/accounts/conta-ig-teste/instagram/business-discovery?username=padaria.ficticia"));
    expect(busca?.auth).toBe("Bearer chave-da-conta");

    // levar para a Nova bio e gerar opções com IA a partir do perfil consultado
    await page.getByRole("button", { name: "Levar para a Nova bio" }).click();
    await expect(page.getByTestId("base")).toContainText("@padaria.ficticia");
    await expect(page.getByLabel("Nome (campo Nome do Instagram)")).toHaveValue("Padaria Fictícia");
    await expect(page.getByLabel(/Linha 1/)).toHaveValue("Amante de pães 🍞🥐🥖");
    await page.getByRole("button", { name: "Gerar opções com IA para @padaria.ficticia" }).click();
    await expect(page.getByTestId("opcao")).toHaveCount(3);
    expect(prompts.at(-1)).toContain("@padaria.ficticia");
    expect(prompts.at(-1)).toContain("Amante de pães");
    expect(prompts.at(-1)).not.toContain("produtora.bp");
    await expect(page.getByText("A IA escreveu a partir da bio de @padaria.ficticia")).toBeVisible();
  } finally {
    zernio.close();
    ia.close();
    await sql(`DELETE FROM instagram_accounts WHERE id = 'e2e_bp_zern'`);
  }
});
