import Link from "next/link";
import { db } from "@/lib/db";
import { lerPlanejamento, montarAutomaticos, parseAno, planejamentoVazio } from "@/lib/planejamento";
import { can, requirePermission } from "@/lib/session";
import { formatDateTime, cn } from "@/lib/utils";
import { PageHeader } from "@/components/ui";
import { PlanejamentoEditor } from "@/components/planejamento/editor";

export const metadata = { title: "Planejamento" };

function anoAtual() {
  return Number(new Intl.DateTimeFormat("en", { year: "numeric", timeZone: "America/Sao_Paulo" }).format(new Date()));
}

/** Totais por mês do ano (índice 0 = janeiro) para as linhas de KPI com fonte automática. */
async function totaisDoAno(ano: number) {
  const inicio = new Date(Date.UTC(ano, 0, 1));
  const fim = new Date(Date.UTC(ano + 1, 0, 1));
  const [receitas, clientes, vendas] = await Promise.all([
    db.financialEntry.groupBy({ by: ["competenceMonth"], where: { deletedAt: null, type: "RECEITA", competenceYear: ano }, _sum: { amount: true }, _count: { _all: true } }),
    db.$queryRaw<{ mes: number; n: bigint }[]>`SELECT EXTRACT(MONTH FROM "createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Sao_Paulo')::int AS mes, COUNT(*) AS n
      FROM clients WHERE "deletedAt" IS NULL AND "createdAt" >= ${inicio} AND "createdAt" < ${fim} GROUP BY 1`,
    db.$queryRaw<{ mes: number; n: bigint }[]>`SELECT EXTRACT(MONTH FROM "saleDate")::int AS mes, COUNT(*) AS n
      FROM sales WHERE "deletedAt" IS NULL AND status = 'ATIVA' AND "saleDate" >= ${inicio} AND "saleDate" < ${fim} GROUP BY 1`,
  ]);
  const zero = () => Array<number>(12).fill(0);
  const t = { receita: zero(), receitasQtd: zero(), clientes: zero(), vendas: zero() };
  for (const r of receitas) {
    t.receita[r.competenceMonth - 1] = r._sum.amount ?? 0;
    t.receitasQtd[r.competenceMonth - 1] = r._count._all;
  }
  for (const r of clientes) t.clientes[r.mes - 1] = Number(r.n);
  for (const r of vendas) t.vendas[r.mes - 1] = Number(r.n);
  return t;
}

export default async function PlanejamentoPage({ searchParams }: { searchParams: Promise<{ ano?: string }> }) {
  const me = await requirePermission("planejamento", "ver");
  const hoje = anoAtual();
  const ano = parseAno((await searchParams).ano, hoje);
  const [registro, anosSalvos, totais] = await Promise.all([
    db.planejamento.findUnique({ where: { ano } }),
    db.planejamento.findMany({ select: { ano: true }, orderBy: { ano: "asc" } }),
    totaisDoAno(ano),
  ]);
  const anos = [...new Set([...anosSalvos.map((a) => a.ano), hoje, hoje + 1, ano])].sort((a, b) => a - b);
  const podeEditar = can(me, "planejamento", registro ? "editar" : "criar");
  const autor = registro?.updatedById ? await db.user.findUnique({ where: { id: registro.updatedById }, select: { name: true } }) : null;

  return (
    <>
      <PageHeader
        eyebrow="Planejamento"
        title={`Planejamento Estratégico ${ano}`}
        description={registro ? `Atualizado em ${formatDateTime(registro.updatedAt)}${autor ? ` por ${autor.name}` : ""}.` : "Este ano ainda não tem planejamento salvo."}
      />
      <nav aria-label="Ano" className="mb-6 flex flex-wrap gap-2">
        {anos.map((a) => (
          <Link
            key={a}
            href={`/planejamento?ano=${a}`}
            aria-current={a === ano ? "page" : undefined}
            className={cn(
              "rounded-full border px-3 py-1 font-mono text-xs",
              a === ano ? "border-brand-600 bg-brand-600 text-white" : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300",
            )}
          >
            {a}
          </Link>
        ))}
      </nav>
      <PlanejamentoEditor
        key={`${ano}-${registro?.updatedAt.getTime() ?? 0}`}
        ano={ano}
        inicial={registro ? lerPlanejamento(registro.dados) : planejamentoVazio()}
        novo={!registro}
        automaticos={montarAutomaticos(totais)}
        podeEditar={podeEditar}
      />
    </>
  );
}
