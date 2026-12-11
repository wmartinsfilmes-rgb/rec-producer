import Link from "next/link";
import { Brl } from "@/components/finance/money-cell";
import { Plus } from "lucide-react";
import { db } from "@/lib/db";
import { CONTRACT_STATUS_LABELS, CONTRACT_STATUS_TONE, QUOTE_STATUS_LABELS, QUOTE_STATUS_TONE, SALE_STATUS_LABELS, contractCode, quoteCode, saleCode } from "@/lib/labels";
import { can, type CurrentUser } from "@/lib/session";
import { Badge, Button, Card } from "@/components/ui";

/** Orçamentos, vendas e contratos de um cliente, na ficha dele. */
export async function ClientCommercial({ me, clientId }: { me: CurrentUser; clientId: string }) {
  if (!can(me, "comercial", "ver")) return null;
  const [quotes, sales, contracts] = await Promise.all([
    db.quote.findMany({ where: { clientId, deletedAt: null }, orderBy: { number: "desc" }, take: 10 }),
    db.sale.findMany({ where: { clientId, deletedAt: null }, orderBy: { number: "desc" }, take: 10 }),
    db.contract.findMany({ where: { clientId, deletedAt: null }, orderBy: { number: "desc" }, take: 10 }),
  ]);
  const sold = sales.filter((s) => s.status === "ATIVA").reduce((a, s) => a + s.total, 0);
  const row = (href: string, code: string, label: string, right: React.ReactNode) => (
    <li key={href} className="flex items-center justify-between gap-3 py-2 text-sm">
      <Link href={href} className="min-w-0 truncate hover:underline"><span className="font-mono text-xs">{code}</span> · {label}</Link>
      <span className="flex shrink-0 items-center gap-2">{right}</span>
    </li>
  );
  return (
    <Card className="p-6">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold">Comercial</h2>
          <p className="text-xs text-zinc-500">Total vendido: <Brl cents={sold} /></p>
        </div>
        {can(me, "comercial", "criar") && <Link href={`/comercial/orcamentos/novo?cliente=${clientId}`}><Button variant="secondary"><Plus className="size-4" />Novo orçamento</Button></Link>}
      </div>
      {quotes.length + sales.length + contracts.length === 0 ? <p className="text-sm text-zinc-500">Nenhum orçamento, venda ou contrato.</p> : (
        <div className="space-y-4">
          {quotes.length > 0 && <div><h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Orçamentos</h3><ul className="divide-y divide-zinc-100 dark:divide-zinc-800">{quotes.map((q) => row(`/comercial/orcamentos/${q.id}`, quoteCode(q.number), q.title, <><span className="tabular-nums"><Brl cents={q.total} /></span><Badge tone={QUOTE_STATUS_TONE[q.status]}>{QUOTE_STATUS_LABELS[q.status]}</Badge></>))}</ul></div>}
          {sales.length > 0 && <div><h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Vendas</h3><ul className="divide-y divide-zinc-100 dark:divide-zinc-800">{sales.map((s) => row(`/comercial/vendas/${s.id}`, saleCode(s.number), s.description, <><span className="tabular-nums"><Brl cents={s.total} /></span><Badge tone={s.status === "ATIVA" ? "green" : "red"}>{SALE_STATUS_LABELS[s.status]}</Badge></>))}</ul></div>}
          {contracts.length > 0 && <div><h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Contratos</h3><ul className="divide-y divide-zinc-100 dark:divide-zinc-800">{contracts.map((c) => row(`/comercial/contratos/${c.id}`, contractCode(c.number), c.title, <Badge tone={CONTRACT_STATUS_TONE[c.status]}>{CONTRACT_STATUS_LABELS[c.status]}</Badge>))}</ul></div>}
        </div>
      )}
    </Card>
  );
}
