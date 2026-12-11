import Link from "next/link";
import { Brl } from "@/components/finance/money-cell";
import { Plus } from "lucide-react";
import { db } from "@/lib/db";
import { CAMPAIGN_STATUS_LABELS, CAMPAIGN_STATUS_TONE } from "@/lib/marketing";
import { can, requirePermission } from "@/lib/session";
import { formatDate } from "@/lib/validators";
import { Badge, Button, Card, PageHeader, Select, tdClass, thClass } from "@/components/ui";

export const metadata = { title: "Meta Business" };
const nf = new Intl.NumberFormat("pt-BR");

export default async function MetaPage({ searchParams }: { searchParams: Promise<{ situacao?: string }> }) {
  const me = await requirePermission("marketing", "ver");
  const sp = await searchParams;
  const status = sp.situacao && sp.situacao in CAMPAIGN_STATUS_LABELS ? (sp.situacao as keyof typeof CAMPAIGN_STATUS_LABELS) : undefined;
  const rows = await db.adCampaign.findMany({
    where: { deletedAt: null, ...(status ? { status } : {}) },
    orderBy: [{ startDate: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }],
    include: { client: { select: { name: true, tradeName: true } } },
  });
  const spent = rows.reduce((s, r) => s + (r.spent ?? 0), 0);
  const budget = rows.reduce((s, r) => s + (r.budget ?? 0), 0);
  const active = rows.filter((r) => r.status === "ATIVA").length;
  return (
    <>
      <PageHeader
        eyebrow="Marketing"
        title="Meta Business"
        description="Campanhas de anúncios no Instagram e Facebook: verba, gasto e resultado."
        actions={can(me, "marketing", "criar") && <Link href="/marketing/meta/novo"><Button><Plus className="size-4" />Nova campanha</Button></Link>}
      />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Card className="p-4"><p className="eyebrow">Campanhas ativas</p><p className="mt-1 text-2xl font-medium">{active}</p></Card>
        <Card className="p-4"><p className="eyebrow">Verba prevista</p><p className="mt-1 text-2xl font-medium tabular-nums"><Brl cents={budget} /></p></Card>
        <Card className="p-4"><p className="eyebrow">Total gasto</p><p className="mt-1 text-2xl font-medium tabular-nums"><Brl cents={spent} /></p></Card>
      </div>
      <Card>
        <form className="flex gap-2 border-b border-zinc-200 p-3 dark:border-zinc-800">
          <Select name="situacao" defaultValue={sp.situacao ?? ""} aria-label="Situação" className="max-w-xs">
            <option value="">Todas as situações</option>
            {Object.entries(CAMPAIGN_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <Button type="submit" variant="secondary">Filtrar</Button>
        </form>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr className="border-b border-zinc-200 dark:border-zinc-800">
              <th className={thClass}>Campanha</th><th className={thClass}>Período</th><th className={thClass}>Situação</th>
              <th className={`${thClass} text-right`}>Gasto / verba</th><th className={`${thClass} text-right`}>Resultados</th><th className={`${thClass} text-right`}>Custo por resultado</th>
            </tr></thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {rows.map((c) => (
                <tr key={c.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                  <td className={tdClass}>
                    <Link href={`/marketing/meta/${c.id}`} className="font-medium hover:underline">{c.name}</Link>
                    <p className="text-xs text-zinc-500">{c.objective} · {c.platforms}{c.client ? ` · ${c.client.tradeName ?? c.client.name}` : ""}</p>
                  </td>
                  <td className={tdClass}>{c.startDate ? `${formatDate(c.startDate)}${c.endDate ? ` a ${formatDate(c.endDate)}` : ""}` : "—"}</td>
                  <td className={tdClass}><Badge tone={CAMPAIGN_STATUS_TONE[c.status]}>{CAMPAIGN_STATUS_LABELS[c.status]}</Badge></td>
                  <td className={`${tdClass} text-right tabular-nums`}><Brl cents={c.spent ?? 0} />{c.budget != null && <span className="text-zinc-500"> / <Brl cents={c.budget} /></span>}</td>
                  <td className={`${tdClass} text-right tabular-nums`}>{c.results != null ? `${nf.format(c.results)}${c.resultLabel ? ` ${c.resultLabel}` : ""}` : "—"}</td>
                  <td className={`${tdClass} text-right tabular-nums`}>{c.results && c.spent ? <Brl cents={Math.round(c.spent / c.results)} /> : "—"}</td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={6} className="p-8 text-center text-sm text-zinc-500">Nenhuma campanha cadastrada.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
      <p className="mt-4 text-xs text-zinc-500">Os números são lançados à mão por enquanto, copiados do Gerenciador de Anúncios. A leitura automática entra na fase de Integrações, com a sua conta Meta Business.</p>
    </>
  );
}
