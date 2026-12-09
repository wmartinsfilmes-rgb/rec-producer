import { z } from "zod";

/** nonce muda a cada sucesso: use como `key` para limpar formulários de inclusão. */
export type FormState = { ok?: boolean; message?: string; errors?: Record<string, string>; nonce?: number; link?: string } | undefined;

export function zodErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
