# REC Producer

ERP da produtora REC Producer: financeiro, clientes, comercial, marketing, produção e administrativo.
Destino: https://ap.recproducer.com.br

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · PostgreSQL · Prisma 7 · Better Auth · Vitest · Playwright

## Rodar localmente

```bash
pnpm install
cp .env.example .env          # preencha DATABASE_URL e BETTER_AUTH_SECRET
pnpm prisma migrate dev
pnpm criar-admin --nome "Nome Completo" --email pessoa@empresa.com.br
pnpm dev
```

O e-mail (Resend) é opcional. Sem `RESEND_API_KEY` e `MAIL_FROM`, o administrador gera um link de acesso em Configurações > Usuários e envia para a pessoa (vale 72 horas, uso único). Em desenvolvimento, os e-mails aparecem no terminal. A instalação (`/instalacao`) cria o primeiro administrador já com senha.
O primeiro administrador define a senha em `/esqueci-senha`.

## Testes

```bash
pnpm test        # regras (Vitest)
pnpm typecheck
# ponta a ponta: servidor com MAIL_TRANSPORT=console AUTH_SIGNIN_LIMIT=100, log em /tmp/next.log
pnpm exec playwright test
```

## Implantação (Cloudflare Workers + Supabase)

O sistema roda no Cloudflare Workers com o adaptador OpenNext, em `https://app.recproducer.com.br`.

1. Banco: projeto Supabase "REC Producer". As migrations já foram aplicadas; as novas rodam na publicação quando `DIRECT_URL` (Session pooler, porta 5432) está nas variáveis de build.
2. Workers Builds (painel do Cloudflare > Workers > rec-producer > Settings > Build), ligado a este repositório:
   - comando de build: `pnpm cf:build`
   - comando de deploy: `pnpm cf:deploy`
   - variável de build (Secret): `DIRECT_URL`
3. Segredos do Worker (Settings > Variables and Secrets, tipo **Secret**): `DATABASE_URL` (Transaction pooler, porta 6543), `BETTER_AUTH_SECRET`, `SETUP_TOKEN` e, quando usados, `ZERNIO_API_KEY`, `ANTHROPIC_API_KEY`, `EMAIL_*`, `ASAAS_*`, `INSTAGRAM_*`, além de `SUPABASE_SECRET_KEY` (fotos e vídeos). `BETTER_AUTH_URL` e `SUPABASE_URL` já vêm do `wrangler.jsonc`.
4. Fotos e vídeos dos posts ficam no Supabase Storage, bucket privado `midia` (grátis: 1 GB no total, até 50 MB por arquivo).
5. O domínio `app.recproducer.com.br` é criado pelo próprio deploy (rota `custom_domain` no `wrangler.jsonc`).
6. Abra `/instalacao`, informe o `SETUP_TOKEN` e crie o primeiro administrador com a senha dele.

Testar no simulador do Workers: crie `.dev.vars` (mesmas variáveis, banco local) e rode `pnpm cf:build && pnpm exec wrangler dev --local-upstream localhost:8787`.
Roda no plano grátis do Workers (limite de 10 ms de CPU por pedido).

## Fases

1. Fundação (login, convite, recuperação de senha, perfis, permissões, registro de atividades, layout) — pronta
2. Administrativo: pessoas (funcionários e departamentos) — pronta
3. Clientes (cadastro PF/PJ, contatos, histórico de relacionamento) — pronta
4. Financeiro (visão por ano e mês, lançamentos, parcelas, custos por trabalho, contas a pagar/receber, importação da planilha .xlsx) — pronta
5. Comercial (catálogo, orçamentos com impressão/PDF, vendas com parcelas a receber, contratos) — pronta
6. Produção · 7. Administrativo: rotina · 8. Marketing · 9. Integrações · 10. Relatórios e lançamento
