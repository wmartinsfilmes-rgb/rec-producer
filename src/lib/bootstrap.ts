import "server-only";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { auth } from "./auth";
import { db } from "./db";
import { allPermissions } from "./permissions";

/** A instalação só existe enquanto o banco não tem nenhum usuário e SETUP_TOKEN está definido. */
export async function setupAvailable() {
  return !!process.env.SETUP_TOKEN && (await db.user.count()) === 0;
}

export function tokenMatches(given: string) {
  const expected = process.env.SETUP_TOKEN ?? "";
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return expected.length >= 16 && a.length === b.length && timingSafeEqual(a, b);
}

export async function createFirstAdmin(name: string, email: string) {
  const ctx = await auth.$context;
  const hash = await ctx.password.hash(randomBytes(32).toString("base64url"));
  await db.$transaction(async (tx) => {
    if ((await tx.user.count()) > 0) throw new Error("O sistema já foi instalado.");
    const role =
      (await tx.role.findFirst({ where: { isSystem: true } })) ??
      (await tx.role.create({ data: { name: "Administrador", description: "Acesso total ao sistema", isSystem: true } }));
    await tx.rolePermission.createMany({ data: allPermissions().map((p) => ({ ...p, roleId: role.id })), skipDuplicates: true });
    const user = await tx.user.create({ data: { name, email, roleId: role.id } });
    await tx.account.create({ data: { userId: user.id, accountId: user.id, providerId: "credential", password: hash } });
    await tx.activityLog.create({ data: { action: "create", entity: "Usuario", entityId: user.id, summary: `Administrador ${name} criado na instalação` } });
  });
  const base = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
  await auth.api.requestPasswordReset({ body: { email, redirectTo: `${base}/redefinir-senha` } });
}
