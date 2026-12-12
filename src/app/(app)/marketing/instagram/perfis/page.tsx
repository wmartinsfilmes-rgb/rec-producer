import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { db } from "@/lib/db";
import { ZERNIO } from "@/lib/instagram-perfis";
import { can, requirePermission } from "@/lib/session";
import { formatDateTime } from "@/lib/utils";
import { Badge, Button, Card, PageHeader, tdClass, thClass } from "@/components/ui";
import { NovoPerfilZernio, PerfilZernioAcoes } from "@/components/marketing/zernio-perfis";

export const metadata = { title: "Perfis do Instagram" };
const nf = new Intl.NumberFormat("pt-BR");

export default async function PerfisInstagramPage() {
  const me = await requirePermission("marketing", "ver");
  const canEdit = can(me, "marketing", "editar");
  const [contas, clientes] = await Promise.all([
    db.instagramAccount.findMany({
      where: ZERNIO,
      orderBy: { createdAt: "asc" },
      select: { id: true, username: true, followersCount: true, lastSyncAt: true, lastSyncError: true, client: { select: { name: true, tradeName: true } }, _count: { select: { media: true } } },
    }),
    canEdit
      ? db.client.findMany({ where: { deletedAt: null, NOT: { instagramAccount: { is: { fonte: "zernio" } } } }, select: { id: true, name: true, tradeName: true }, orderBy: { name: "asc" }, take: 1000 })
      : Promise.resolve([]),
  ]);
  const temProdutora = contas.some((c) => !c.client);
  return (
    <>
      <PageHeader
        eyebrow="Marketing · Instagram"
        title="Perfis do Instagram"
        description="Cada cliente tem a sua conta no Zernio com o Instagram conectado. Cadastre aqui a chave de API do Zernio de cada um."
        actions={<Link href="/marketing/instagram"><Button variant="secondary"><ArrowLeft className="size-4" />Voltar ao Instagram</Button></Link>}
      />

      <Card className="mb-8 overflow-x-auto">
        <table className="w-full min-w-[720px]" data-testid="perfis-zernio">
          <thead className="border-b border-zinc-200 dark:border-zinc-800">
            <tr><th className={thClass}>Cliente</th><th className={thClass}>Instagram</th><th className={thClass}>Seguidores</th><th className={thClass}>Situação</th>{canEdit && <th className={thClass} />}</tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {contas.map((c) => (
              <tr key={c.id} className="align-top">
                <td className={tdClass}>{c.client ? c.client.tradeName ?? c.client.name : "REC Producer (produtora)"}</td>
                <td className={tdClass}><Link href={`/marketing/instagram?perfil=${c.id}`} className="font-medium text-brand-700 hover:underline">@{c.username}</Link><p className="text-xs text-zinc-500">{c._count.media} publicações guardadas</p></td>
                <td className={`${tdClass} tabular-nums`}>{c.followersCount != null ? nf.format(c.followersCount) : "—"}</td>
                <td className={tdClass}>
                  {c.lastSyncError ? <Badge tone="red">Com erro</Badge> : c.lastSyncAt ? <Badge tone="green">Funcionando</Badge> : <Badge>Aguardando</Badge>}
                  <p className="mt-1 max-w-xs text-xs text-zinc-500">{c.lastSyncError ?? (c.lastSyncAt ? `Atualizado em ${formatDateTime(c.lastSyncAt)}` : "Ainda não atualizado")}</p>
                </td>
                {canEdit && <td className={tdClass}><PerfilZernioAcoes accountId={c.id} username={c.username} /></td>}
              </tr>
            ))}
            {!contas.length && <tr><td colSpan={5} className={`${tdClass} text-zinc-500`}>Nenhum perfil cadastrado ainda.</td></tr>}
          </tbody>
        </table>
      </Card>

      {canEdit && (
        <Card className="p-6">
          <h2 className="text-lg font-medium">Cadastrar perfil</h2>
          <ol className="mb-4 mt-2 list-decimal space-y-1 pl-5 text-sm text-zinc-600 dark:text-zinc-400">
            <li>No Zernio do cliente, conecte o Instagram dele (conta profissional: empresa ou criador).</li>
            <li>Em Settings &gt; API keys, crie uma chave e copie.</li>
            <li>Escolha o cliente abaixo e cole a chave. O sistema confere a chave e já puxa perfil, seguidores e publicações.</li>
          </ol>
          <NovoPerfilZernio clients={clientes.map((c) => ({ id: c.id, label: c.tradeName ? `${c.tradeName} (${c.name})` : c.name }))} temProdutora={temProdutora} />
        </Card>
      )}
    </>
  );
}
