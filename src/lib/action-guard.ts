import type { FormState } from "./form";
import { ForbiddenError } from "./session";

/** Converte falta de permissão em mensagem de formulário; outros erros (inclusive redirect) seguem. */
export function guard<T>(fn: () => Promise<T>): Promise<T | FormState> {
  return fn().catch((e) => {
    if (e instanceof ForbiddenError) return { message: e.message };
    throw e;
  });
}
