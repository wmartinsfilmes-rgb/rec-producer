import { todayBR } from "@/lib/finance";
import { Brl } from "@/components/finance/money-cell";
import Link from "next/link";
import { FileText, Plus } from "lucide-react";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { QUOTE_STATUS_LABELS, QUOTE_STATUS_TONE, quoteCode } from "@/lib/labels";
import { can, requirePermission } from "@/lib/session";
import { formatDate } from "@/lib/validators";
import { Badge, Button, Card, Input, PageHeader, Select, tdClass, thClass } from "@/components/ui";
import { Pagination } from "@/components/pagination";

export const metadata = { title: "Orçamentos" };
const PER_PAGE = 25;
const STATUSES = Object.keys(QUOTE_STATUS_LABELS) as (keyof typeof QUOTE_STATUS_LABELS)[];

export default async function QuotesPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; cliente?: string; pagina?: string }> }) {
  const me = await requirePermission("comercial", "ver");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.pagina) || 1);
  const num = Number(sp.q?.replace(/\D/g, ""));
  const where: Prisma.QuoteWhereInput = {
    deletedAt: null,
    ...(sp.q && { OR: [{ title: { contains: sp.q, mode: "insensitive" } }, { client: { name: { contains: sp.q, mode: "insensitive" } } }, { client: { tradeName: { contains: sp.q, mode: "insensitive" } } }, ...(num && num < 2 ** 31 ? [{ number: num }] : [])] }),
    ...(STATUSES.includes(sp.status as never) && { status: sp.status as never }),
    ...(sp.cliente && { clientId: sp.cliente }),
  };
  const [rows, total, sums] = await Promise.all([
    db.quote.findMany({ where, orderBy: { number: "desc" }, skip: (page - 1) * PER_PAGE, take: PER_PAGE, include: { client: { select: { name: true, tradeName: true } } } }),
    db.quote.count({ where }),
    db.quote.groupBy({ by: ["status"], where: { deletedAt: null }, _sum: { total: true }, _count: true }),
  ]);
  const stat = (s: string) => sums.find((x) => x.status === s);
  const filtered = sp.q || sp.status || sp.cliente;
  const today = todayBR().toISOString().slice(0, 10);

  return (
    <>
      <PageHeader title="Orçamentos" description="Propostas para clientes. Ao aprovar, o orçamento vira uma venda."
        actions={can(me, "comercial", "criar") && <Link href="/comercial/orcamentos/novo"><Button><Plus className="size-4" />Novo orçamento</Button></Link>} />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        {(["RASCUNHO", "ENVIADO", "APROVADO"] as const).map((s) => (
          <Link key={s} href={`/comercial/orcamentos?status=${s}`} className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm hover:border-brand-600 dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">{QUOTE_STATUS_LABELS[s]}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums"><Brl cents={stat(s)?._sum.total ?? 0} /></p>
            <p className="text-xs text-zinc-500">{stat(s)?._count ?? 0} orçamento(s)</p>
          </Link>
        ))}
      </div>
      <Card>
        <form className="grid gap-2 border-b border-zinc-200 p-3 sm:grid-cols-4 dark:border-zinc-800">
          <Input name="q" defaultValue={sp.q} placeholder="Número, título ou cliente…" className="sm:col-span-2" />
          <Select name="status" defaultValue={sp.status ?? ""} aria-label="Status">
            <option value="">Todos os status</option>
            {STATUSES.map((s) => <option key={s} value={s}>{QUOTE_STATUS_LABELS[s]}</option>)}
          </Select>
          <div className="flex gap-2">
            <Button type="submit" variant="secondary">Filtrar</Button>
            {filtered && <Link href="/comercial/orcamentos" className="inline-flex items-center px-2 text-sm text-zinc-500 hover:underline">Limpar</Link>}
          </div>
        </form>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead className="border-b border-zinc-200 dark:border-zinc-800">
              <tr><th className={thClass}>Número</th><th className={thClass}>Cliente / título</th><th className={thClass}>Data</th><th className={thClass}>Validade</th><th className={`${thClass} text-right`}>Total</th><th className={thClass}>Status</th><th className={thClass}><span className="sr-only">Página A4</span></th></tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {rows.length === 0 && <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-zinc-500">{filtered ? "Nenhum orçamento com esses filtros." : "Nenhum orçamento ainda."}</td></tr>}
              {rows.map((q) => {
                const expired = ["RASCUNHO", "ENVIADO"].includes(q.status) && q.validUntil && q.validUntil.toISOString().slice(0, 10) < today;
                return (
                  <tr key={q.id}>
                    <td className={`${tdClass} font-mono text-xs`}><Link href={`/comercial/orcamentos/${q.id}`} className="hover:underline">{quoteCode(q.number)}</Link></td>
                    <td className={tdClass}><Link href={`/comercial/orcamentos/${q.id}`} className="font-medium hover:underline">{q.client.tradeName ?? q.client.name}</Link><p className="text-xs text-zinc-500">{q.title}</p></td>
                    <td className={`${tdClass} text-zinc-600`}>{formatDate(q.issueDate)}</td>
                    <td className={`${tdClass} ${expired ? "text-red-700" : "text-zinc-600"}`}>{formatDate(q.validUntil) || "—"}{expired && " (vencido)"}</td>
                    <td className={`${tdClass} text-right tabular-nums`}><Brl cents={q.total} /></td>
                    <td className={tdClass}><Badge tone={QUOTE_STATUS_TONE[q.status]}>{QUOTE_STATUS_LABELS[q.status]}</Badge></td>
                    <td className={`${tdClass} text-right`}><Link href={`/imprimir/orcamento/${q.id}`} target="_blank" aria-label={`Página A4 do ${quoteCode(q.number)}`} className="inline-flex items-center gap-1 whitespace-nowrap text-sm text-brand-700 hover:underline"><FileText className="size-4" />A4 / PDF</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Pagination page={page} total={total} perPage={PER_PAGE} params={{ q: sp.q, status: sp.status, cliente: sp.cliente }} />
      </Card>
    </>
  );
}
