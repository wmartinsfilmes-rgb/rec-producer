import http from "node:http";
import { expect, test } from "@playwright/test";
import { loginAdmin } from "./helpers";

// IA SIMULADA (Claude): o servidor precisa subir com ANTHROPIC_API_KEY=chave-de-teste
// ANTHROPIC_BASE_URL=http://127.0.0.1:4014 e o teste rodar com E2E_IA=1. Somente dados fictícios.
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
      const text = body.system ? ROTEIRO : prompt.startsWith("Crie um título") ? `Título sugerido ${run}` : `Tema sugerido ${run}: bastidores de uma gravação.`;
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
  try {
    await loginAdmin(page);
    await page.locator('[data-nav-group="destaque"]').first().getByRole("link", { name: "Método REC" }).click();
    await expect(page.getByRole("heading", { name: "Método REC" })).toBeVisible();

    // modelo de roteiro guardado na aba Modelos
    await page.getByRole("navigation", { name: "Método REC" }).getByRole("link", { name: "Modelos" }).click();
    await page.getByLabel("Nome do modelo").fill(`Modelo teste ${run}`);
    await page.getByLabel("Roteiro", { exact: true }).fill("## Abertura\n[Plano aberto]\nFrase curta de modelo fictício.");
    await page.getByRole("button", { name: "Guardar modelo" }).click();
    await expect(page.getByText("Modelo guardado.")).toBeVisible();
    await expect(page.getByRole("link", { name: new RegExp(`Modelo teste ${run}`) })).toBeVisible();
    await expect(page.getByTestId("templates-headline")).toContainText("Templates de headline (29)");
    await expect(page.getByTestId("templates-headline")).toContainText("Erros que você comete ao fazer");

    await page.goto("/marketing/metodo-rec");
    await page.getByRole("link", { name: "Novo roteiro" }).click();

    // título sem tópico não inspira; tópico inspira; depois o título
    await expect(page.getByRole("button", { name: "Inspirar título" })).toBeDisabled();
    await page.getByRole("button", { name: "Inspirar tópico" }).click();
    await expect(page.getByLabel("Sobre o que é este vídeo?")).toHaveValue(`Tema sugerido ${run}: bastidores de uma gravação.`);
    await page.getByRole("button", { name: "Inspirar título" }).click();
    await expect(page.getByLabel("Qual é o título deste vídeo?")).toHaveValue(`Título sugerido ${run}`);

    // detalhes: Instagram, nota e PDF
    await page.getByRole("button", { name: "+ Instagram" }).click();
    await page.getByLabel("Link do Instagram").fill(`https://www.instagram.com/reel/teste${run}/`);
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

    // modelo de referência
    await page.getByRole("checkbox", { name: new RegExp(`Modelo teste ${run}`) }).check();

    // duração
    await expect(page.getByTestId("faixa-palavras")).toHaveText("15 s · 56–69 palavras");
    await page.getByLabel("Duração do vídeo").fill("90");
    await expect(page.getByTestId("faixa-palavras")).toHaveText("1 min 30 s · 338–413 palavras");

    await page.getByRole("button", { name: "Gerar roteiro" }).click();
    await expect(page).toHaveURL(/\/marketing\/metodo-rec\/roteiros\/[^/]+$/);
    const texto = page.getByTestId("texto-roteiro");
    await expect(texto).toContainText(`[Câmera passando pelo set ${run}]`);
    await expect(texto).toContainText("## Abertura");
    await expect(page.getByText("Topo de funil, Meio de funil", { exact: true })).toBeVisible();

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
    expect(prompt).toContain(`https://www.instagram.com/reel/teste${run}/`);
    expect(prompt).toContain("Falar da luz natural.");
    expect(prompt).toContain(`<modelo nome="Modelo teste ${run}">\n## Abertura\n[Plano aberto]\nFrase curta de modelo fictício.\n</modelo>`);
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

    await expect(page.getByRole("link", { name: `Modelo teste ${run}` })).toBeVisible();

    // aparece na lista
    await page.goto("/marketing/metodo-rec");
    await expect(page.getByRole("link", { name: new RegExp(`Título sugerido ${run}`) })).toBeVisible();
  } finally {
    server.close();
  }
});
