// Gera o Prisma Client para o Cloudflare Workers (runtime "cloudflare").
// O schema.prisma continua no runtime Node (Mac, testes e scripts); aqui é feita uma cópia
// temporária com `runtime = "cloudflare"` só para a publicação.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const src = readFileSync("prisma/schema.prisma", "utf8");
const out = src.replace(/provider\s*=\s*"prisma-client"\n/, (m) => `${m}  runtime  = "cloudflare"\n  compilerBuild = "small"\n`);
if (out === src) throw new Error("Bloco generator não encontrado em prisma/schema.prisma");
writeFileSync("prisma/.schema-cloudflare.prisma", out);
execFileSync("pnpm", ["exec", "prisma", "generate", "--schema", "prisma/.schema-cloudflare.prisma"], { stdio: "inherit" });
