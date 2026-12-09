import "server-only";
import { randomBytes } from "node:crypto";
import { auth } from "./auth";

export const ACCESS_LINK_HOURS = 72;
export const appUrl = () =>
  process.env.BETTER_AUTH_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

/**
 * Link para criar/trocar a senha, no mesmo formato do Better Auth (/redefinir-senha?token=…),
 * usado quando o envio de e-mail está desligado: o administrador copia e manda para a pessoa.
 */
export async function createAccessLink(userId: string) {
  const ctx = await auth.$context;
  const token = randomBytes(24).toString("base64url");
  await ctx.internalAdapter.createVerificationValue({
    value: userId,
    identifier: `reset-password:${token}`,
    expiresAt: new Date(Date.now() + ACCESS_LINK_HOURS * 3600_000),
  });
  return `${appUrl()}/redefinir-senha?token=${token}`;
}
