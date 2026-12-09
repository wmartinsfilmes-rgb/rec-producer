"use server";

import { z } from "zod";
import { createFirstAdmin, setupAvailable, tokenMatches } from "@/lib/bootstrap";
import { zodErrors, type FormState } from "@/lib/form";

const schema = z.object({
  token: z.string().min(1, "Informe o código de instalação."),
  name: z.string().trim().min(2, "Informe o nome completo.").max(120),
  email: z.email("E-mail inválido.").trim().toLowerCase(),
});

export async function install(_: FormState, formData: FormData): Promise<FormState> {
  if (!(await setupAvailable())) return { message: "O sistema já foi instalado." };
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { errors: zodErrors(parsed.error) };
  if (!tokenMatches(parsed.data.token)) return { errors: { token: "Código de instalação incorreto." } };
  await createFirstAdmin(parsed.data.name, parsed.data.email);
  return { ok: true, message: `Pronto. Enviamos para ${parsed.data.email} o link para criar a senha.` };
}
