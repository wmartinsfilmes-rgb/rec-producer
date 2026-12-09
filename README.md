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

## Implantação (Vercel)

1. Importe o repositório na Vercel, região `gru1` (São Paulo).
2. Crie o projeto no Supabase na região São Paulo. Em Connect, copie a string do Transaction pooler para `DATABASE_URL` e a do Session pooler para `DIRECT_URL`. Configure essas e as demais variáveis do `.env.example` na Vercel.
3. Comando de build: `pnpm db:migrate && pnpm build`.
4. Domínio: adicione `ap.recproducer.com.br` no projeto e crie o CNAME indicado pela Vercel no DNS.
5. Abra `/instalacao`, informe o `SETUP_TOKEN` e crie o primeiro administrador com a senha dele.

## Fases

1. Fundação (login, convite, recuperação de senha, perfis, permissões, registro de atividades, layout) — pronta
2. Administrativo: pessoas (funcionários e departamentos) — pronta
3. Clientes (cadastro PF/PJ, contatos, histórico de relacionamento) — pronta
4. Financeiro (visão por ano e mês, lançamentos, parcelas, custos por trabalho, contas a pagar/receber, importação da planilha .xlsx) — pronta
5. Comercial (catálogo, orçamentos com impressão/PDF, vendas com parcelas a receber, contratos) — pronta
6. Produção · 7. Administrativo: rotina · 8. Marketing · 9. Integrações · 10. Relatórios e lançamento
