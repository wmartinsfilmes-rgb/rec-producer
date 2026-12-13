import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * IA dos roteiros (Método REC) e do rascunho de perfil.
 *
 * Padrão: Workers AI, a IA da própria Cloudflare (binding "AI" no wrangler.jsonc). É GRÁTIS dentro da cota
 * diária do plano gratuito (10 mil "neurons" por dia, renova à 0h UTC = 21h de Brasília), sem chave e sem cartão.
 * Um roteiro gasta em torno de 100 a 150 neurons com o modelo padrão.
 * Modelo: variável IA_MODELO (wrangler.jsonc); sem ela, WORKERS_AI_MODELO_PADRAO.
 *
 * Opcional: se ANTHROPIC_API_KEY existir (paga), usa o Claude no lugar. ANTHROPIC_BASE_URL só para testes.
 */
export const IA_MODEL = "claude-opus-5-5";
export const WORKERS_AI_MODELO_PADRAO = "@cf/google/gemma-4-26b-a4b-it";
/** Limite de saída no Workers AI (inclui o "raciocínio" do modelo): um roteiro de 4 min tem ~1.000 palavras (~2 mil tokens). */
const WORKERS_AI_MAX_SAIDA = 16384;
/** Texto de cada PDF que vai para a IA grátis (o resto é cortado para não gastar a cota do dia). */
const PDF_MAX_CHARS = 30_000;

type ConversionResult = { name: string; format: "markdown" | "text" | "error"; data?: string; error?: string };
type AiBinding = {
  run(model: string, input: Record<string, unknown>): Promise<unknown>;
  toMarkdown(docs: { name: string; blob: Blob }[]): Promise<ConversionResult[]>;
};

function aiBinding(): AiBinding | null {
  try {
    return (getCloudflareContext().env as { AI?: AiBinding }).AI ?? null;
  } catch {
    return null; // fora do Cloudflare (Mac, testes)
  }
}

const anthropicKey = () => !!process.env.ANTHROPIC_API_KEY?.trim();
export const iaConfigured = () => anthropicKey() || !!aiBinding();

export class IaError extends Error {}

type GenOpts = { system?: string; prompt: string; pdfs?: { data: Buffer; name?: string }[]; maxTokens?: number; effort?: "low" | "medium" | "high"; timeoutMs?: number };

export async function generateText(opts: GenOpts): Promise<{ text: string; model: string }> {
  if (anthropicKey()) return generateAnthropic(opts);
  const ai = aiBinding();
  if (ai) return generateWorkersAi(ai, opts);
  throw new IaError("A IA ainda não está configurada.");
}

// ---------------- Workers AI (grátis) ----------------

/** Traduz os erros do Workers AI para mensagens simples. Códigos: developers.cloudflare.com/workers-ai/platform/errors */
function workersAiError(e: unknown): IaError {
  const msg = e instanceof Error ? e.message : String(e);
  if (/4006|daily free allocation|neurons/i.test(msg)) return new IaError("A cota grátis de IA de hoje acabou. Ela renova todo dia às 21h (horário de Brasília). Tente de novo depois desse horário.");
  if (/3040|capacity|429|rate limit|too many/i.test(msg)) return new IaError("A IA grátis está ocupada agora. Espere um minuto e tente de novo.");
  if (/5035|403|paid plan/i.test(msg)) return new IaError("Esse modelo de IA não está disponível no plano grátis. Avise o suporte do sistema.");
  return new IaError("A IA respondeu com erro. Tente de novo em instantes.");
}

async function pdfsComoTexto(ai: AiBinding, pdfs: { data: Buffer; name?: string }[]) {
  if (!pdfs.length) return "";
  let res: ConversionResult[];
  try {
    res = await ai.toMarkdown(pdfs.map((p, i) => ({ name: p.name || `anexo-${i + 1}.pdf`, blob: new Blob([new Uint8Array(p.data)], { type: "application/pdf" }) })));
  } catch {
    throw new IaError("Não consegui ler os PDFs anexados. Tente de novo ou envie sem os PDFs.");
  }
  const partes = res.map((r) => {
    if (r.format === "error" || !r.data?.trim()) throw new IaError(`Não consegui ler o PDF ${r.name} (ele pode ser só imagem). Envie sem ele ou cole o texto numa nota.`);
    const t = r.data.trim();
    return `Conteúdo do PDF anexado "${r.name}"${t.length > PDF_MAX_CHARS ? " (início)" : ""}:\n"""\n${t.slice(0, PDF_MAX_CHARS)}\n"""`;
  });
  return "\n\n" + partes.join("\n\n");
}

type ChatOut = { choices?: { message?: { content?: string | null }; finish_reason?: string }[]; response?: string };

async function generateWorkersAi(ai: AiBinding, opts: GenOpts) {
  const model = process.env.IA_MODELO?.trim() || WORKERS_AI_MODELO_PADRAO;
  const prompt = opts.prompt + (await pdfsComoTexto(ai, opts.pdfs ?? []));
  let out: ChatOut;
  try {
    out = (await ai.run(model, {
      messages: [...(opts.system ? [{ role: "system", content: opts.system }] : []), { role: "user", content: prompt }],
      max_completion_tokens: Math.min(opts.maxTokens ?? WORKERS_AI_MAX_SAIDA, WORKERS_AI_MAX_SAIDA),
      temperature: 0.7,
      // Pedidos curtos (Inspirar, rascunho de perfil: effort "low") vão sem raciocínio, para responder em segundos.
      // O roteiro raciocina antes de escrever, o que ajuda a modelar a referência bloco a bloco.
      chat_template_kwargs: { enable_thinking: opts.effort !== "low" },
    })) as ChatOut;
  } catch (e) {
    console.error("Workers AI:", e instanceof Error ? e.message : e);
    throw workersAiError(e);
  }
  const choice = out?.choices?.[0];
  const text = (choice?.message?.content ?? out?.response ?? "").trim();
  if (choice?.finish_reason === "length") throw new IaError("O roteiro ficou maior que o limite. Tente uma duração menor.");
  if (!text) throw new IaError("A IA não devolveu texto. Tente de novo.");
  return { text, model: model.split("/").pop()! };
}

// ---------------- Claude (opcional, pago) ----------------

let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic({ maxRetries: 2 }));

async function generateAnthropic(opts: GenOpts) {
  const content: Anthropic.Beta.BetaContentBlockParam[] = [
    ...(opts.pdfs ?? []).map((p) => ({ type: "document" as const, source: { type: "base64" as const, media_type: "application/pdf" as const, data: p.data.toString("base64") } })),
    { type: "text", text: opts.prompt },
  ];
  let msg: Anthropic.Beta.BetaMessage;
  try {
    const stream = getClient().beta.messages.stream(
      {
        model: IA_MODEL,
        max_tokens: opts.maxTokens ?? 64000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: opts.effort ?? "medium" },
        ...(opts.system && { system: opts.system }),
        messages: [{ role: "user", content }],
      },
      { timeout: opts.timeoutMs ?? 300_000 },
    );
    msg = await stream.finalMessage();
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw new IaError("A IA recusou a chave. Confira ANTHROPIC_API_KEY.");
    if (e instanceof Anthropic.RateLimitError) throw new IaError("Limite de uso da IA atingido. Aguarde um pouco e tente de novo.");
    if (e instanceof Anthropic.BadRequestError) throw new IaError("A IA não aceitou o pedido (confira se os PDFs abrem normalmente).");
    if (e instanceof Anthropic.APIError) throw new IaError(`A IA respondeu com erro${e.status ? ` (${e.status})` : ""}. Tente de novo.`);
    throw e;
  }
  if (msg.stop_reason === "refusal") throw new IaError("A IA não quis escrever sobre esse tema. Tente reformular o tópico.");
  const text = msg.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text).join("").trim();
  if (!text) throw new IaError("A IA não devolveu texto. Tente de novo.");
  if (msg.stop_reason === "max_tokens") throw new IaError("O roteiro ficou maior que o limite. Tente uma duração menor.");
  return { text, model: msg.model };
}

// ---------------- Transcrição (grátis, Workers AI) ----------------

/** Modelo de voz para texto do Workers AI (aceita o áudio de MP4/M4A/MP3 em base64). */
const WHISPER = "@cf/openai/whisper-large-v3-turbo";

/** Transcreve a fala de um vídeo ou áudio (até ~25 MB). Só funciona no Cloudflare. */
export async function transcribe(data: ArrayBuffer): Promise<string> {
  const ai = aiBinding();
  if (!ai) throw new IaError("A transcrição só funciona no sistema publicado.");
  let out: { text?: string };
  try {
    out = (await ai.run(WHISPER, { audio: Buffer.from(data).toString("base64"), language: "pt", vad_filter: true })) as { text?: string };
  } catch (e) {
    console.error("Whisper:", e instanceof Error ? e.message : e);
    throw workersAiError(e);
  }
  return (out?.text ?? "").trim();
}
