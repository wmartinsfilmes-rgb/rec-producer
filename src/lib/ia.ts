import "server-only";
import Anthropic from "@anthropic-ai/sdk";

/**
 * IA dos roteiros (Método REC): Claude, da Anthropic. O Wellington coloca ANTHROPIC_API_KEY no .env.
 * Opcional: ANTHROPIC_BASE_URL (só para testes, lido pelo próprio SDK).
 */
export const IA_MODEL = "claude-opus-5-5";
export const iaConfigured = () => !!process.env.ANTHROPIC_API_KEY?.trim();

export class IaError extends Error {}

let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic({ maxRetries: 2 }));

export async function generateText(opts: { system?: string; prompt: string; pdfs?: { data: Buffer }[]; maxTokens?: number; effort?: "low" | "medium" | "high"; timeoutMs?: number }) {
  if (!iaConfigured()) throw new IaError("A IA ainda não está configurada.");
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
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw new IaError("A IA recusou a chave. Confira ANTHROPIC_API_KEY no .env.");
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
