import "dotenv/config";
import http from "node:http";
import { expect, test } from "@playwright/test";
import pg from "pg";
import { loginAdmin } from "./helpers";

async function sql(q: string, params: unknown[] = []) {
  const c = new pg.Client({ connectionString: process.env.DATABASE_URL?.replace(/\?.*$/, "") });
  await c.connect();
  try { return await c.query(q, params); } finally { await c.end(); }
}

// IA SIMULADA (Claude): o servidor precisa subir com ANTHROPIC_API_KEY=chave-de-teste
// ANTHROPIC_BASE_URL=http://127.0.0.1:4014 e o teste rodar com E2E_IA=1. Somente dados fictícios.
// Zernio SIMULADO: ZERNIO_API_KEY=chave-de-teste ZERNIO_API_URL=http://127.0.0.1:4015/api/v1
test.skip(process.env.E2E_IA !== "1", "rode com E2E_IA=1 e a IA simulada");
test.describe.configure({ timeout: 120_000 });
test.use({ actionTimeout: 10_000 });

const run = Date.now();
const ROTEIRO = `## Abertura\n\n[Câmera passando pelo set ${run}]\n\nVocê já reparou como um vídeo bom prende nos primeiros segundos?\n\n## Fechamento\n\n[Logo da REC]\n\nSiga para ver o próximo.`;

test("método REC: inspirar, detalhes, estruturas, gerar roteiro e ver só a narração", async ({ page }) => {
  type Block = { type: string; text?: string; source?: { media_type: string } };
  const calls: { path: string; key?: string; beta?: string; body: { model: string; system?: string; stream?: boolean; fallbacks?: unknown; messages: { content: Block[] }[] } }[] = [];
  const server = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      const body = JSON.parse(raw);
      calls.push({ path: req.url!, key: (req.headers["x-api-key"] as string) ?? req.headers.authorization?.replace(/^Bearer /, ""), beta: req.headers["anthropic-beta"] as string, body });
      const blocks: Block[] = body.messages[0].content;
      const prompt = blocks[blocks.length - 1].text!;
      const text = body.system ? ROTEIRO : prompt.includes("Responda apenas com um JSON")
        ? JSON.stringify({ niche: `Padaria artesanal ${run}`, city: "Cidade Fictícia", audience: "Famílias do bairro", offer: "Pães de fermentação natural", differentials: "", tone: "Acolhedor", cta: "Pedir pelo WhatsApp" })
        : prompt.includes("Crie um título") ? `Título sugerido ${run}` : `Tema sugerido ${run}: bastidores de uma gravação.`;
      res.writeHead(200, { "content-type": "text/event-stream" });
      const ev = (type: string, data: object) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
      ev("message_start", { message: { id: "msg_teste", type: "message", role: "assistant", model: "claude-opus-5-5", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 0 } } });
      ev("content_block_start", { index: 0, content_block: { type: "text", text: "" } });
      ev("content_block_delta", { index: 0, delta: { type: "text_delta", text } });
      ev("content_block_stop", { index: 0 });
      ev("message_delta", { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 50 } });
      ev("message_stop", {});
      res.end();
    });
  });
  await new Promise<void>((r) => server.listen(4014, "127.0.0.1", r));
  const metaCalls: { url: string; auth?: string }[] = [];
  const meta = http.createServer((req, res) => {
    metaCalls.push({ url: decodeURIComponent(req.url!), auth: req.headers.authorization });
    res.writeHead(200, { "content-type": "application/json" });
    if (req.url!.startsWith("/api/v1/accounts?") || req.url === "/api/v1/accounts")
      return res.end(JSON.stringify({ accounts: [{ _id: "conta-ig-teste", platform: "instagram", username: "rec_teste", metadata: { loginMethod: "facebook_login" } }] }));
    res.end(JSON.stringify({ profile: { id: "1", username: `padaria_${run}`, name: "Padaria Fictícia", biography: "Pães artesanais. Peça pelo WhatsApp.", website: null, followersCount: 1200, mediaCount: 40 }, media: [{ id: "m1", caption: "Fornada de hoje!" }] }));
  });
  await new Promise<void>((r) => meta.listen(4015, "127.0.0.1", r));
  try {
    await loginAdmin(page);

    // cliente fictício e o perfil dele, puxado do Instagram (Zernio simulado) e conferido
    await page.goto("/clientes/novo");
    await page.getByLabel("Razão social").fill(`Padaria Fictícia ${run} Ltda`);
    await page.getByRole("button", { name: "Salvar cliente" }).click();
    await expect(page.getByText("Cliente cadastrado.")).toBeVisible();
    // perfil do Instagram (Zernio) ligado ao cliente, como em Marketing > Instagram > Perfis do Instagram
    await sql(`INSERT INTO instagram_accounts (id, "igUserId", "clientId", username, fonte, "tokenEnc", "tokenExpiresAt", "updatedAt") SELECT $1, $1, id, $2, 'zernio', 'x', now() + interval '1 year', now() FROM clients WHERE name = $3`, [`e2e_rt_${run}`, `padaria_${run}`, `Padaria Fictícia ${run} Ltda`]);
    await page.goto("/marketing/metodo-rec/perfis");
    await page.getByRole("link", { name: "Novo perfil" }).click();
    await page.getByLabel("Perfil do Instagram").selectOption({ label: `@padaria_${run} · Padaria Fictícia ${run} Ltda` });
    await page.getByLabel("@ para puxar").fill(`@padaria_${run}`);
    await page.getByRole("button", { name: "Puxar do Instagram" }).click();
    await expect(page.getByText(`Rascunho montado a partir de @padaria_${run}.`)).toBeVisible();
    await expect(page.getByLabel("Nicho / segmento")).toHaveValue(`Padaria artesanal ${run}`);
    await expect(page.getByLabel("Perfil do Instagram")).toHaveValue(/.+/);
    expect(metaCalls[1].url).toBe(`/api/v1/accounts/conta-ig-teste/instagram/business-discovery?username=padaria_${run}&limit=12`);
    expect(metaCalls[1].auth).toBe("Bearer chave-de-teste");
    await page.getByLabel("Tom de voz (opcional)").fill("Acolhedor e simples");
    await page.getByRole("button", { name: "Criar perfil" }).click();
    await expect(page.getByText("Perfil salvo.")).toBeVisible();
    await expect(page.getByLabel("@ do Instagram")).toHaveValue(`@padaria_${run}`);
    await page.getByRole("main").getByRole("link", { name: "Novo roteiro" }).click();
    await expect(page.getByLabel(/Para qual perfil é este roteiro/)).toHaveValue(/.+/);
    await page.locator('[data-nav-group="destaque"]').first().getByRole("link", { name: "Método REC" }).click();
    await expect(page.getByRole("heading", { name: "Método REC" })).toBeVisible();

    // pela lista, o cliente é escolhido no passo 1
    await page.getByRole("link", { name: "Novo roteiro" }).click();
    await expect(page.getByLabel(/Para qual perfil é este roteiro/)).toHaveValue("");
    await page.getByLabel(/Para qual perfil é este roteiro/).selectOption({ label: `@padaria_${run} · Padaria Fictícia ${run} Ltda` });

    // título sem tópico não inspira; tópico inspira; depois o título
    await expect(page.getByRole("button", { name: "Inspirar título" })).toBeDisabled();
    await page.getByRole("button", { name: "Inspirar tópico" }).click();
    await expect(page.getByLabel("Sobre o que é este vídeo?")).toHaveValue(`Tema sugerido ${run}: bastidores de uma gravação.`);
    await page.getByRole("button", { name: "Inspirar título" }).click();
    await expect(page.getByLabel("Qual é o título deste vídeo?")).toHaveValue(`Título sugerido ${run}`);

    // detalhes: Instagram, nota e PDF
    await page.getByRole("button", { name: "+ Instagram" }).click();
    await page.getByLabel("Link do Instagram").fill(`https://www.instagram.com/reel/teste${run}/`);
    await page.getByLabel("Fala do vídeo de referência").fill(`Fala fictícia da referência ${run}.`);
    await page.getByRole("button", { name: "+ Nota de texto" }).click();
    await page.getByLabel("Nota de texto").fill("Falar da luz natural.");
    await page.getByRole("button", { name: "+ PDF" }).click();
    await page.getByLabel("Arquivo PDF").setInputFiles({ name: "briefing.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n% teste\n") });

    // estruturas: as 4 primeiras vêm marcadas; marca Peso emocional
    await expect(page.getByLabel(/Ganchos virais/)).toBeChecked();
    await expect(page.getByLabel(/Gatilhos psicológicos/)).not.toBeChecked();
    await page.getByLabel(/Peso emocional/).check();

    // etapa do funil: Topo vem marcado; "Todos" marca as 3; desmarca Fundo => Topo + Meio
    await expect(page.getByRole("checkbox", { name: /Topo de funil/ })).toBeChecked();
    await page.getByRole("checkbox", { name: /^Todos/ }).check();
    await expect(page.getByRole("checkbox", { name: /Fundo de funil/ })).toBeChecked();
    await page.getByRole("checkbox", { name: /Fundo de funil/ }).uncheck();
    await expect(page.getByRole("checkbox", { name: /^Todos/ })).not.toBeChecked();

    // duração
    await expect(page.getByTestId("faixa-palavras")).toHaveText("15 s · 56–69 palavras");
    await page.getByLabel("Duração do vídeo").fill("90");
    await expect(page.getByTestId("faixa-palavras")).toHaveText("1 min 30 s · 338–413 palavras");

    // (7) gatilhos escolhidos
    await page.getByRole("checkbox", { name: /^Mistério/ }).check();
    await page.getByRole("checkbox", { name: /^Autoridade/ }).check();

    await page.getByRole("button", { name: "Gerar roteiro" }).click();
    await expect(page).toHaveURL(/\/marketing\/metodo-rec\/roteiros\/[^/]+$/);
    const texto = page.getByTestId("texto-roteiro");
    await expect(texto).toContainText(`[Câmera passando pelo set ${run}]`);
    await expect(texto).toContainText("## Abertura");
    await expect(page.getByText("Topo de funil, Meio de funil", { exact: true })).toBeVisible();
    await expect(page.getByText("Mistério, Autoridade", { exact: true })).toBeVisible();

    const gen = calls.find((c) => c.body.system)!;
    expect(gen.key).toBe("chave-de-teste");
    expect(gen.path).toContain("/v1/messages");
    expect(gen.body.model).toBe("claude-opus-5-5");
    expect(gen.body.stream).toBe(true);
    expect(gen.body.fallbacks).toBe("default");
    expect(gen.beta).toContain("server-side-fallback-2026-07-01");
    const blocks = gen.body.messages[0].content;
    const prompt = blocks[blocks.length - 1].text!;
    expect(prompt).toContain("Duração: 1 min 30 s. A narração deve ter entre 338 e 413 palavras");
    expect(prompt).toContain("Peso emocional");
    expect(prompt).toContain("o vídeo passa por topo de funil, meio de funil, nesta ordem");
    expect(prompt).not.toContain("Gatilhos psicológicos");
    expect(prompt).toContain("GATILHOS ESCOLHIDOS (obrigatório): use os gatilhos Mistério, Autoridade.");
    expect(prompt).toContain(`https://www.instagram.com/reel/teste${run}/`);
    expect(prompt).toContain("Falar da luz natural.");
    expect(prompt).toContain(`Fala fictícia da referência ${run}.`);
    expect(prompt).toContain("MODELAGEM DA REFERÊNCIA");
    expect(prompt).toContain(`- Nicho / segmento: Padaria artesanal ${run}`);
    expect(prompt).toContain("- Tom de voz: Acolhedor e simples");
    expect(gen.body.system).toContain("escreve roteiros para os clientes dela");
    // o Inspirar também recebe o perfil
    expect(calls.find((c) => !c.body.system && c.body.messages[0].content.at(-1)!.text!.includes("Crie um título"))!.body.messages[0].content.at(-1)!.text).toContain("PERFIL DO CLIENTE");
    expect(prompt).toContain("Templates de headline do Método REC");
    expect(blocks[0].type).toBe("document");
    expect(blocks[0].source?.media_type).toBe("application/pdf");

    // só narração
    await page.getByRole("radio", { name: "Só narração" }).click();
    await expect(texto).not.toContainText("[Câmera");
    await expect(texto).not.toContainText("## Abertura");
    await expect(texto).toContainText("Você já reparou como um vídeo bom prende");

    // baixar .txt
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Baixar .txt" }).click()]);
    expect(download.suggestedFilename()).toBe(`titulo-sugerido-${run}-narracao.txt`);

    // aparece na lista
    await page.goto("/marketing/metodo-rec");
    await expect(page.getByRole("link", { name: new RegExp(`Título sugerido ${run}`) })).toContainText(`Padaria Fictícia ${run} Ltda`);
  } finally {
    server.close();
    meta.close();
  }
});
