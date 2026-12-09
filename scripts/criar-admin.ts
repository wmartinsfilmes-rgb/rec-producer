/**
 * Cria o perfil Administrador (se não existir) e o primeiro usuário administrador.
 * Uso: pnpm criar-admin --nome "Nome Completo" --email pessoa@empresa.com.br
 * Depois, a pessoa define a senha em /esqueci-senha.
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { parseArgs } from "node:util";
import { hashPassword } from "better-auth/crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { allPermissions } from "../src/lib/permissions";

const { values } = parseArgs({ options: { nome: { type: "string" }, email: { type: "string" } } });
const name = values.nome?.trim();
const email = values.email?.trim().toLowerCase();
if (!name || !email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  console.error('Uso: pnpm criar-admin --nome "Nome Completo" --email pessoa@empresa.com.br');
  process.exit(1);
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

async function main() {
  const role =
    (await db.role.findFirst({ where: { isSystem: true } })) ??
    (await db.role.create({ data: { name: "Administrador", description: "Acesso total ao sistema", isSystem: true } }));
  await db.rolePermission.createMany({ data: allPermissions().map((p) => ({ ...p, roleId: role.id })), skipDuplicates: true });

  if (await db.user.findUnique({ where: { email } })) {
    console.error(`Já existe um usuário com o e-mail ${email}.`);
    process.exit(1);
  }
  const hash = await hashPassword(randomBytes(32).toString("base64url"));
  const user = await db.user.create({ data: { name: name!, email: email!, roleId: role.id } });
  await db.account.create({ data: { userId: user.id, accountId: user.id, providerId: "credential", password: hash } });
  await db.activityLog.create({ data: { action: "create", entity: "Usuario", entityId: user.id, summary: `Administrador ${name} criado pelo script de instalação` } });
  console.log(`Administrador criado: ${name} <${email}>.\nPara definir a senha, abra /esqueci-senha e informe este e-mail.`);
}

main().finally(() => db.$disconnect());
