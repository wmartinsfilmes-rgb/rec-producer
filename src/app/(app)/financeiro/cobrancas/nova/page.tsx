import { db } from "@/lib/db";
import { asaasConfigured, asaasSandbox } from "@/lib/asaas";
import { todayBR } from "@/lib/finance";
import { requirePermission } from "@/lib/session";
import { toDateInput } from "@/lib/validators";
import { Alert, Card, PageHeader } from "@/components/ui";
import { ChargeForm } from "@/components/finance/charge-parts";

export const metadata = { title: "Nova cobrança" };

export default async function NewChargePage({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  await requirePermission("financeiro", "criar");
  const sp = await searchParams;
  const configured = asaasConfigured();
  const clients = await db.client.findMany({ where: { deletedAt: null }, orderBy: { name: "asc" }, select: { id: true, name: true, tradeName: true, document: true } });
  return (
    <>
      <PageHeader eyebrow="Financeiro" title="Nova cobrança" description="Boleto com Pix pelo Asaas, já lançado em Contas a receber." />
      {configured && asaasSandbox() && <div className="mb-4"><Alert tone="info">A chave colada é do ambiente de TESTE do Asaas: as cobranças não são reais.</Alert></div>}
      <Card className="p-5">
        {configured ? (
          <ChargeForm
            clients={clients.map((c) => ({ id: c.id, name: c.tradeName || c.name, hasDocument: !!c.document }))}
            clientId={clients.some((c) => c.id === sp.cliente) ? sp.cliente! : ""}
            today={toDateInput(todayBR())}
          />
        ) : (
          <p className="text-sm text-zinc-600">O Asaas ainda não foi ligado ao sistema. Falta colar a chave de API do Asaas (ASAAS_API_KEY) nos segredos do Cloudflare. Depois disso esta tela passa a gerar cobranças.</p>
        )}
      </Card>
    </>
  );
}
