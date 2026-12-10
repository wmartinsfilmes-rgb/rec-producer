import Link from "next/link";
import { Brl } from "@/components/finance/money-cell";
import { Plus } from "lucide-react";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { SALE_STATUS_LABELS, quoteCode, saleCode } from "@/lib/labels";
import { can, requirePermission } from "@/lib/session";
import { formatDate } from "@/lib/validators";
import { Badge, Button, Card, Input, PageHeader, Select, tdClass, thClass } from "@/components/ui";
import { Pagination } from "@/components/pagination";

export const metadata = { title: "Vendas" };
const PER_PAGE = 25;

export default async function SalesPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; ano?: string; pagina?: string }> }) {
  const me = await requirePermission("comercial", "ver");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.pagina) || 1);
  const year = Number(sp.ano) || null;
  const num = Number(sp.q?.replace(/\D/g, ""));
  const where: Prisma.SaleWhereInput = {
    deletedAt: null,
    ...(sp.q && { OR: [{ description: { contains: sp.q, mode: "insensitive" } }, { client: { name: { contains: sp.q, mode: "insensitive" } } }, { client: { tradeName: { contains: sp.q, mode: "insensitive" } } }, ...(num ? [{ number: num }] : [])] }),
    ...((sp.status === "ATIVA" || sp.status === "CANCELADA") && { status: sp.status }),
    ...(year && { saleDate: { gte: new Date(Date.UTC(year, 0, 1)), lt: new Date(Date.UTC(year + 1, 0, 1)) } }),
  };
  const [rows, total, agg, years] = await Promise.all([
    db.sale.findMany({ where, orderBy: [{ saleDate: "desc" }, { number: "desc" }], skip: (page - 1) * PER_PAGE, take: PER_PAGE, include: { client: { select: { name: true, tradeName: true } }, quote: { select: { number: true } } } }),
    db.sale.count({ where }),
    db.sale.aggregate({ where: { ...where, status: "ATIVA" }, _sum: { total: true }, _count: true }),
    db.$queryRaw<{ y: number }[]>`SELECT DISTINCT EXTRACT(YEAR FROM "saleDate")::int AS y FROM sales WHERE "deletedAt" IS NULL ORDER BY y DESC`,
  ]);
  const filtered = sp.q || sp.status || sp.ano;
  return (
    <>
      <PageHeader title="Vendas" description="Vendas fechadas, vindas de orçamentos aprovados ou registradas direto."
        actions={can(me, "comercial", "criar") && <Link href="/comercial/vendas/novo"><Button><Plus className="size-4" />Registrar venda</Button></Link>} />
      <div className="mb-6 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Vendas ativas{filtered ? " no filtro" : ""}</p>
        <p className="mt-1 text-xl font-semibold tabular-nums"><Brl cents={agg._sum.total ?? 0} /></p>
        <p className="text-xs text-zinc-500">{agg._count} venda(s)</p>
      </div>
      <Card>
        <form className="grid gap-2 border-b border-zinc-200 p-3 sm:grid-cols-4 dark:border-zinc-800">
          <Input name="q" defaultValue={sp.q} placeholder="Número, descrição ou cliente…" className="sm:col-span-2" />
          <Select name="ano" defaultValue={sp.ano ?? ""} aria-label="Ano">
            <option value="">Todos os anos</option>
            {years.map((y) => <option key={y.y} value={y.y}>{y.y}</option>)}
          </Select>
          <div className="flex gap-2">
            <Select name="status" defaultValue={sp.status ?? ""} aria-label="Status">
              <option value="">Ativas e canceladas</option>
              <option value="ATIVA">Ativas</option>
              <option value="CANCELADA">Canceladas</option>
            </Select>
            <Button type="submit" variant="secondary">Filtrar</Button>
          </div>
        </form>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead className="border-b border-zinc-200 dark:border-zinc-800"><tr><th className={thClass}>Número</th><th className={thClass}>Cliente / descrição</th><th className={thClass}>Data</th><th className={thClass}>Origem</th><th className={`${thClass} text-right`}>Valor</th><th className={thClass}>Status</th></tr></thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {rows.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-zinc-500">{filtered ? "Nenhuma venda com esses filtros." : "Nenhuma venda ainda."}</td></tr>}
              {rows.map((s) => (
                <tr key={s.id}>
                  <td className={`${tdClass} font-mono text-xs`}><Link href={`/comercial/vendas/${s.id}`} className="hover:underline">{saleCode(s.number)}</Link></td>
                  <td className={tdClass}><Link href={`/comercial/vendas/${s.id}`} className="font-medium hover:underline">{s.client.tradeName ?? s.client.name}</Link><p className="text-xs text-zinc-500">{s.description}</p></td>
                  <td className={`${tdClass} text-zinc-600`}>{formatDate(s.saleDate)}</td>
                  <td className={`${tdClass} text-zinc-600`}>{s.quote ? quoteCode(s.quote.number) : "Direta"}</td>
                  <td className={`${tdClass} text-right tabular-nums`}><Brl cents={s.total} /></td>
                  <td className={tdClass}><Badge tone={s.status === "ATIVA" ? "green" : "red"}>{SALE_STATUS_LABELS[s.status]}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={page} total={total} perPage={PER_PAGE} params={{ q: sp.q, status: sp.status, ano: sp.ano }} />
      </Card>
    </>
  );
}
