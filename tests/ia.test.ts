import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const env: { AI?: unknown } = {};
vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: () => ({ env }) }));

const { generateText, iaConfigured, IaError } = await import("../src/lib/ia");

describe("IA grátis (Workers AI)", () => {
  beforeEach(() => {
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.IA_MODELO;
    delete env.AI;
  });

  it("sem binding e sem chave, fica desligada", () => {
    expect(iaConfigured()).toBe(false);
  });

  it("usa o binding AI com o modelo padrão, system e PDFs em texto", async () => {
    const run = vi.fn().mockResolvedValue({ choices: [{ message: { content: "## Abertura\nOi" }, finish_reason: "stop" }] });
    const toMarkdown = vi.fn().mockResolvedValue([{ name: "a.pdf", format: "markdown", data: "texto do pdf" }]);
    env.AI = { run, toMarkdown };
    expect(iaConfigured()).toBe(true);
    const r = await generateText({ system: "sys", prompt: "pedido", pdfs: [{ data: Buffer.from("%PDF-1.4"), name: "a.pdf" }] });
    expect(r).toEqual({ text: "## Abertura\nOi", model: "gemma-4-26b-a4b-it" });
    const [model, input] = run.mock.calls[0];
    expect(model).toBe("@cf/google/gemma-4-26b-a4b-it");
    expect(input.messages[0]).toEqual({ role: "system", content: "sys" });
    expect(input.messages[1].content).toContain("pedido");
    expect(input.messages[1].content).toContain("texto do pdf");
    expect(input.chat_template_kwargs).toEqual({ enable_thinking: true });
  });

  it("Inspirar (effort low) vai sem raciocínio", async () => {
    const run = vi.fn().mockResolvedValue({ choices: [{ message: { content: "Tema" }, finish_reason: "stop" }] });
    env.AI = { run, toMarkdown: vi.fn() };
    await generateText({ prompt: "x", effort: "low", maxTokens: 4096 });
    expect(run.mock.calls[0][1].chat_template_kwargs).toEqual({ enable_thinking: false });
  });

  it("cota do dia esgotada vira mensagem simples", async () => {
    env.AI = { run: vi.fn().mockRejectedValue(new Error("4006: you have used up your daily free allocation of 10,000 neurons")), toMarkdown: vi.fn() };
    await expect(generateText({ prompt: "x" })).rejects.toThrow(/21h/);
    await expect(generateText({ prompt: "x" })).rejects.toBeInstanceOf(IaError);
  });

  it("resposta cortada pelo limite avisa", async () => {
    env.AI = { run: vi.fn().mockResolvedValue({ choices: [{ message: { content: "meio" }, finish_reason: "length" }] }), toMarkdown: vi.fn() };
    await expect(generateText({ prompt: "x" })).rejects.toThrow(/duração menor/);
  });
});
