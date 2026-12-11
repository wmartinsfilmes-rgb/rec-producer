import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// O ERP é todo dinâmico (cada tela depende do usuário logado), então não usa cache incremental.
// buildCommand: só o next build (o "pnpm build" geraria de novo o Prisma Client para Node).
export default { ...defineCloudflareConfig({}), buildCommand: "pnpm exec next build" };
