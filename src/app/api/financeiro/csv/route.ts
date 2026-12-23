import { db } from "@/lib/db";
import { toCsv } from "@/lib/csv";
import { MONTHS, entryStatus, entryText, todayBR } from "@/lib/finance";
import { entryInclude, parseYear } from "@/lib/finance-query";
import { can, getCurrentUser } from "@/lib/session";
import { formatDate } from "@/lib/validators";

const STATUS = { PAGO: "Pago/recebido", ABERTO: "Em aberto", VENCIDO: "Vencido" } as const;

export async function GET(request: Request) {
  const me = await getCurrentUser();
  if (!me || !can(me, "financeiro", "exportar")) return new Response("Sem permissão", { status: 403 });
  const sp = new URL(request.url).searchParams;
  const year = parseYear(sp.get("ano") ?? "");
  if (!year) return new Response("Ano inválido", { status: 400 });
  const month = Number(sp.get("mes")) || undefined;
  const rows = await db.financialEntry.findMany({
    where: { deletedAt: null, competenceYear: year, ...(month && { competenceMonth: month }) },
    include: entryInclude,
    orderBy: [{ competenceMonth: "asc" }, { dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
  });
  const today = todayBR();
  const money = (c: number) => (c / 100).toFixed(2).replace(".", ",");
  const csv = toCsv(
    ["Ano", "Mês", "Tipo", "Descrição", "Cliente", "Fornecedor/pagador", "Valor (R$)", "Vencimento", "Pago/recebido em", "Status", "Conta", "Categoria", "NF", "Parcela", "Custo do trabalho", "Observações"],
    rows.map((e) => [
      e.competenceYear, MONTHS[e.competenceMonth - 1], e.type === "RECEITA" ? "Receita" : "Despesa", entryText(e.description), e.client?.name, e.counterparty, money(e.amount),
      formatDate(e.dueDate), formatDate(e.paidAt), STATUS[entryStatus(e, today)], e.account?.name, e.category?.name,
      e.invoiceIssued == null ? "" : e.invoiceIssued ? "Sim" : "Não", e.installmentNumber ? `${e.installmentNumber}/${e.installmentTotal}` : "", e.parent && entryText(e.parent.description), e.notes,
    ]),
  );
  const name = month ? `financeiro-${year}-${String(month).padStart(2, "0")}.csv` : `financeiro-${year}.csv`;
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"` } });
}
