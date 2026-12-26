import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { db } from "@/lib/db";
import { can, requirePermission } from "@/lib/session";
import { formatDateTime } from "@/lib/utils";
import { VIDEOS_DO_PERFIL } from "@/lib/radar";
import { ActionButton } from "@/components/action-buttons";
import { Alert, Badge, Card, PageHeader } from "@/components/ui";
import { VideoForm } from "@/components/marketing/radar-forms";
import { refreshRadar, removeItem } from "../../../metodo-rec/radar/actions";

export const metadata = { title: "Vídeos do perfil" };
const nf = new Intl.NumberFormat("pt-BR");

/** Vídeos de um perfil, dos mais engajados para os menos, cada um com o botão de modelar. */
export default async function PerfilParaModelarPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePermission("marketing", "ver");
  const { id } = await params;
  const perfil = await db.radarSource.findFirst({ where: { id, kind: "PERFIL", deletedAt: null } });
  if (!perfil) notFound();
  const videos = await db.radarItem.findMany({
    where: { ...VIDEOS_DO_PERFIL, author: perfil.value },
    orderBy: [{ score: { sort: "desc", nulls: "last" } }, { likes: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
    take: 100,
  });
  const podeCriar = can(me, "marketing", "criar");
  const podeTirar = can(me, "marketing", "excluir");
  return (
    <>
      <PageHeader
        eyebrow="Novos perfis"
        title={`@${perfil.value}`}
        description={<><Link href="/marketing/anotacoes/perfis" className="text-brand-600 hover:underline">← Novos perfis</Link>{perfil.notes && <span className="mt-1 block">{perfil.notes}</span>}</>}
        actions={<a href={`https://www.instagram.com/${perfil.value}/`} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1.5 text-sm text-brand-700 hover:underline">Abrir no Instagram <ExternalLink className="size-3.5" /></a>}
      />
      {perfil.checkError && <div className="mb-4"><Alert>{perfil.checkError}</Alert></div>}
      {podeCriar && (
        <Card className="mb-6 p-5">
          <VideoForm perfilId={perfil.id} />
        </Card>
      )}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-5 py-3 dark:border-zinc-800">
          <div>
            <h2 className="font-medium">Vídeos, do maior engajamento para o menor</h2>
            {perfil.checkedAt && <p className="text-xs text-zinc-500">Consultado no Instagram {formatDateTime(perfil.checkedAt)}</p>}
          </div>
          <ActionButton action={refreshRadar} fields={{ fonte: perfil.id }} label="Atualizar agora" pendingText="Olhando o Instagram…" />
        </div>
        {videos.length ? (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800" aria-label="Vídeos">
            {videos.map((v) => {
              const numeros = [v.views != null && `${nf.format(v.views)} visualizações`, v.likes != null && `${nf.format(v.likes)} curtidas`, v.comments != null && `${nf.format(v.comments)} comentários`].filter(Boolean).join(" · ");
              return (
                <li key={v.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                      {numeros || "Sem números informados"}
                      {v.score != null && v.score >= 1 && <Badge tone="green">{nf.format(v.score)}× a média do perfil</Badge>}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-500">{v.postedAt ? `Postado ${formatDateTime(v.postedAt)}` : `Adicionado pelo link ${formatDateTime(v.createdAt)}`}</p>
                    {v.caption && <p className="mt-2 line-clamp-3 whitespace-pre-line break-words text-sm">{v.caption}</p>}
                    {v.notes && <p className="mt-2 text-sm break-words">{v.notes}</p>}
                    <a href={v.permalink} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm text-brand-700 hover:underline">Assistir no Instagram <ExternalLink className="size-3.5" /></a>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    {podeCriar && <Link href={`/marketing/metodo-rec/roteiros/novo?radar=${v.id}`} className="inline-flex h-9 items-center rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100">Modelar roteiro</Link>}
                    {podeTirar && <ActionButton action={removeItem} fields={{ id: v.id }} label="Remover" confirmMessage="Remover este vídeo da lista?" />}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : <p className="p-8 text-center text-sm text-zinc-500">Nenhum vídeo deste perfil ainda.</p>}
      </Card>
    </>
  );
}
