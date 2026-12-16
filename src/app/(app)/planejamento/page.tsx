import { db } from "@/lib/db";
import { lerPlanejamento, montarAutomaticos, parseAno, planejamentoVazio } from "@/lib/planejamento";
import { can, requirePermission } from "@/lib/session";
import { formatDateTime } from "@/lib/utils";
import { PageHeader } from "@/components/ui";
import { PlanejamentoEditor } from "@/components/planejamento/editor";

export const metadata = { title: "Planejamento" };

/** A pedido do Wellington (16/12/2026), a página mostra só o planejamento de 2027 (sem seletor de ano). */
const ANO_PLANEJAMENTO = 2027;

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
  // ?ano= continua aceito (usado nos testes), mas o menu e a página só levam a 2027.
  const ano = parseAno((await searchParams).ano, ANO_PLANEJAMENTO);
  const [registro, totais] = await Promise.all([db.planejamento.findUnique({ where: { ano } }), totaisDoAno(ano)]);
  const podeEditar = can(me, "planejamento", registro ? "editar" : "criar");
  const autor = registro?.updatedById ? await db.user.findUnique({ where: { id: registro.updatedById }, select: { name: true } }) : null;

  return (
    <>
      <PageHeader
        eyebrow="Administrativo"
        title={`Planejamento Estratégico ${ano}`}
        description={registro ? `Atualizado em ${formatDateTime(registro.updatedAt)}${autor ? ` por ${autor.name}` : ""}.` : "Este ano ainda não tem planejamento salvo."}
      />
      <PlanejamentoEditor
        key={ano}
        ano={ano}
        inicial={registro ? lerPlanejamento(registro.dados) : planejamentoVazio()}
        novo={!registro}
        automaticos={montarAutomaticos(totais)}
        podeEditar={podeEditar}
      />
    </>
  );
}
