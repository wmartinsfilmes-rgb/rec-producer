import { z } from "zod";

export type FormState = { ok?: boolean; message?: string; errors?: Record<string, string> } | undefined;

export function zodErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
