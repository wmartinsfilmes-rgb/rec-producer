import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { discoveryConfigured } from "@/lib/instagram-discovery";
import { can, requirePermission } from "@/lib/session";
import { Alert, Card, PageHeader } from "@/components/ui";
import { ActionButton } from "@/components/action-buttons";
import { PerfilForm } from "@/components/marketing/perfil-form";
import { deletePerfil } from "../actions";
import { perfilIgOptions } from "../clients";

export const metadata = { title: "Perfil do cliente" };

export default async function PerfilPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ salvo?: string }> }) {
  const me = await requirePermission("marketing", "ver");
  const { id } = await params;
  const sp = await searchParams;
  const p = await db.perfilConteudo.findUnique({ where: { id }, include: { client: { select: { name: true, tradeName: true, deletedAt: true, instagramAccount: { select: { fonte: true } } } } } });
  if (!p || (p.client.deletedAt && p.client.instagramAccount?.fonte !== "zernio")) notFound();
  const nome = p.client.tradeName || p.client.name;
  const editar = can(me, "marketing", "editar");
  return (
    <>
      <PageHeader eyebrow="Método REC · Perfil" title={nome} description={<Link href="/marketing/metodo-rec/perfis" className="text-brand-600 hover:underline">← Perfis</Link>}
        actions={
          <div className="flex gap-2">
            {can(me, "marketing", "criar") && <Link href={`/marketing/metodo-rec/roteiros/novo?perfil=${p.id}`} className="inline-flex h-9 items-center rounded-lg bg-accent-600 px-4 text-sm font-medium text-white hover:bg-accent-700">Novo roteiro</Link>}
            {can(me, "marketing", "excluir") && <ActionButton action={deletePerfil} fields={{ id: p.id }} label="Excluir perfil" variant="danger" confirmMessage={`Excluir o perfil de ${nome}? Os roteiros continuam salvos.`} />}
          </div>
        } />
      <div className="mx-auto max-w-3xl space-y-4">
        {sp.salvo && <Alert tone="success">Perfil salvo.</Alert>}
        <Card className="p-5">
          {editar ? (
            <PerfilForm perfis={await perfilIgOptions(p.clientId)} discovery={discoveryConfigured()} values={p} />
          ) : (
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              {([["Instagram", p.instagram], ["Nicho", p.niche], ["Cidade", p.city], ["Público-alvo", p.audience], ["Produtos e serviços", p.offer], ["Diferenciais", p.differentials], ["Tom de voz", p.tone], ["Chamada preferida", p.cta], ["Observações", p.notes]] as const).map(([k, val]) => val ? (
                <div key={k}><dt className="text-zinc-500">{k}</dt><dd className="whitespace-pre-line">{val}</dd></div>
              ) : null)}
            </dl>
          )}
        </Card>
      </div>
    </>
  );
}
