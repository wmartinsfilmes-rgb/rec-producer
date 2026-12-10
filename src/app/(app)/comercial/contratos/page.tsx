import { todayBR } from "@/lib/finance";
import { Brl } from "@/components/finance/money-cell";
import Link from "next/link";
import { ExternalLink, Plus } from "lucide-react";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { CONTRACT_STATUS_LABELS, CONTRACT_STATUS_TONE, contractCode } from "@/lib/labels";
import { can, requirePermission } from "@/lib/session";
import { formatDate } from "@/lib/validators";
import { Badge, Button, Card, Input, PageHeader, Select, tdClass, thClass } from "@/components/ui";

export const metadata = { title: "Contratos" };
const STATUSES = Object.keys(CONTRACT_STATUS_LABELS) as (keyof typeof CONTRACT_STATUS_LABELS)[];

export default async function ContractsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const me = await requirePermission("comercial", "ver");
  const sp = await searchParams;
  const num = Number(sp.q?.replace(/\D/g, ""));
  const where: Prisma.ContractWhereInput = {
    deletedAt: null,
    ...(sp.q && { OR: [{ title: { contains: sp.q, mode: "insensitive" } }, { client: { name: { contains: sp.q, mode: "insensitive" } } }, { client: { tradeName: { contains: sp.q, mode: "insensitive" } } }, ...(num ? [{ number: num }] : [])] }),
    ...(STATUSES.includes(sp.status as never) && { status: sp.status as never }),
  };
  const rows = await db.contract.findMany({ where, orderBy: { number: "desc" }, take: 300, include: { client: { select: { name: true, tradeName: true } } } });
  const today = todayBR();
  const in30 = new Date(today.getTime() + 30 * 86400_000);
  const filtered = sp.q || sp.status;
  return (
    <>
      <PageHeader title="Contratos" description="Contratos com clientes, com vigência e link do documento assinado."
        actions={can(me, "comercial", "criar") && <Link href="/comercial/contratos/novo"><Button><Plus className="size-4" />Novo contrato</Button></Link>} />
      <Card>
        <form className="grid gap-2 border-b border-zinc-200 p-3 sm:grid-cols-4 dark:border-zinc-800">
          <Input name="q" defaultValue={sp.q} placeholder="Número, objeto ou cliente…" className="sm:col-span-2" />
          <Select name="status" defaultValue={sp.status ?? ""} aria-label="Status">
            <option value="">Todos os status</option>
            {STATUSES.map((s) => <option key={s} value={s}>{CONTRACT_STATUS_LABELS[s]}</option>)}
          </Select>
          <div className="flex gap-2">
            <Button type="submit" variant="secondary">Filtrar</Button>
            {filtered && <Link href="/comercial/contratos" className="inline-flex items-center px-2 text-sm text-zinc-500 hover:underline">Limpar</Link>}
          </div>
        </form>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead className="border-b border-zinc-200 dark:border-zinc-800"><tr><th className={thClass}>Número</th><th className={thClass}>Cliente / objeto</th><th className={thClass}>Vigência</th><th className={`${thClass} text-right`}>Valor</th><th className={thClass}>Status</th><th className={thClass}>Documento</th></tr></thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {rows.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-zinc-500">{filtered ? "Nenhum contrato com esses filtros." : "Nenhum contrato ainda."}</td></tr>}
              {rows.map((c) => {
                const ending = c.status === "VIGENTE" && c.endDate && c.endDate <= in30;
                return (
                  <tr key={c.id}>
                    <td className={`${tdClass} font-mono text-xs`}><Link href={`/comercial/contratos/${c.id}`} className="hover:underline">{contractCode(c.number)}</Link></td>
                    <td className={tdClass}><Link href={`/comercial/contratos/${c.id}`} className="font-medium hover:underline">{c.client.tradeName ?? c.client.name}</Link><p className="text-xs text-zinc-500">{c.title}</p></td>
                    <td className={`${tdClass} ${ending ? "text-red-700" : "text-zinc-600"}`}>{c.startDate || c.endDate ? `${formatDate(c.startDate) || "?"} a ${formatDate(c.endDate) || "?"}` : "—"}{ending && (c.endDate! < today ? " (vencido)" : " (vence em breve)")}</td>
                    <td className={`${tdClass} text-right tabular-nums`}>{c.value != null ? <Brl cents={c.value} /> : "—"}</td>
                    <td className={tdClass}><Badge tone={CONTRACT_STATUS_TONE[c.status]}>{CONTRACT_STATUS_LABELS[c.status]}</Badge></td>
                    <td className={tdClass}>{c.fileUrl ? <a href={c.fileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand-700 hover:underline">Abrir<ExternalLink className="size-3" /></a> : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
