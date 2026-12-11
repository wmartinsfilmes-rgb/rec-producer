import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { db } from "./db";
import { sendMail, escapeHtml } from "./mail";

export const auth = betterAuth({
  appName: "REC Producer",
  // Sem BETTER_AUTH_URL (ex.: versão de demonstração), usa o endereço da Vercel.
  baseURL: process.env.BETTER_AUTH_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined),
  // Aceita também os endereços *.vercel.app do projeto (antes do domínio próprio estar no ar).
  trustedOrigins: [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]
    .filter((h): h is string => !!h)
    .map((h) => `https://${h}`),
  database: prismaAdapter(db, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true, // acesso apenas por convite
    minPasswordLength: 10,
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      const name = escapeHtml(user.name);
      await sendMail({
        to: user.email,
        subject: "REC Producer: defina sua senha",
        text: `Olá, ${user.name}.\n\nUse o link abaixo para definir sua senha. Ele vale por 1 hora e só pode ser usado uma vez.\n\n${url}\n\nSe você não pediu isso, ignore este e-mail.`,
        html: `<p>Olá, ${name}.</p><p>Use o link abaixo para definir sua senha. Ele vale por 1 hora e só pode ser usado uma vez.</p><p><a href="${url}">Definir senha</a></p><p>Se você não pediu isso, ignore este e-mail.</p>`,
      });
    },
  },
  user: {
    additionalFields: {
      active: { type: "boolean", defaultValue: true, input: false },
      roleId: { type: "string", required: false, input: false },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    // Guarda a sessão num cookie assinado por 5 min: poupa idas ao banco a cada tela.
    // Usuário desativado continua barrado na hora (getCurrentUser confere "active" no banco).
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  // No Cloudflare o IP real do visitante vem em cf-connecting-ip (usado no limite de tentativas).
  advanced: { ipAddress: { ipAddressHeaders: ["cf-connecting-ip", "x-forwarded-for"] } },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: Number(process.env.AUTH_SIGNIN_LIMIT ?? 5) }, // 5 tentativas por minuto
      "/request-password-reset": { window: 60, max: 3 },
    },
  },
  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          const user = await db.user.findUnique({ where: { id: session.userId }, select: { active: true } });
          if (!user?.active) return false; // usuário desativado não entra
        },
        after: async (session) => {
          await db.activityLog.create({
            data: { userId: session.userId, action: "login", entity: "Sessao", summary: "Entrou no sistema" },
          });
        },
      },
    },
  },
  plugins: [nextCookies()],
});
