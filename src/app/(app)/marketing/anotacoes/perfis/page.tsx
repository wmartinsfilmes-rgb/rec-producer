import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { db } from "@/lib/db";
import { can, requirePermission } from "@/lib/session";
import { formatDateTime } from "@/lib/utils";
import { VIDEOS_DO_PERFIL } from "@/lib/radar";
import { ActionButton } from "@/components/action-buttons";
import { Card, PageHeader } from "@/components/ui";
import { ProfileForm } from "@/components/marketing/radar-forms";
import { removeSource } from "../../metodo-rec/radar/actions";
import { AnotacoesTabs } from "../tabs";

export const metadata = { title: "Novos perfis" };

/** Perfis de profissionais que já viralizaram. É a mesma lista de "Perfis para modelar" do Radar REC. */
export default async function NovosPerfisPage() {
  const me = await requirePermission("marketing", "ver");
  const perfis = await db.radarSource.findMany({ where: { kind: "PERFIL", deletedAt: null }, orderBy: { createdAt: "desc" } });
  const contagem = perfis.length
    ? await db.radarItem.groupBy({ by: ["author"], where: { ...VIDEOS_DO_PERFIL, author: { in: perfis.map((p) => p.value) } }, _count: { _all: true } })
    : [];
  const qtd = new Map(contagem.map((g) => [g.author, g._count._all]));
  const podeTirar = can(me, "marketing", "excluir");
  return (
    <>
      <PageHeader eyebrow="Marketing" title="Anotações" description="Perfis de profissionais que já viralizaram, para pegar vídeos e modelar." />
      <AnotacoesTabs active="perfis" />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        {can(me, "marketing", "criar") && (
          <Card className="self-start p-5">
            <h2 className="mb-3 font-medium">Novo perfil</h2>
            <ProfileForm />
          </Card>
        )}
        {perfis.length ? (
          <ul className="space-y-3" aria-label="Perfis para modelar">
            {perfis.map((p) => {
              const n = qtd.get(p.value) ?? 0;
              return (
                <li key={p.id}>
                  <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
                    <div className="min-w-0 flex-1">
                      <Link href={`/marketing/anotacoes/perfis/${p.id}`} className="inline-flex max-w-full items-center gap-1 text-lg font-medium hover:underline">
                        <span className="truncate">@{p.value}</span><ChevronRight className="size-4 shrink-0 text-zinc-400" />
                      </Link>
                      {p.notes && <p className="text-sm break-words">{p.notes}</p>}
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {n === 1 ? "1 vídeo" : `${n} vídeos`}{p.checkedAt && !p.checkError ? ` · atualizado ${formatDateTime(p.checkedAt)}` : ""}
                      </p>
                      {p.checkError && <p className="mt-1 text-xs text-red-600">{p.checkError}</p>}
                    </div>
                    {podeTirar && <ActionButton action={removeSource} fields={{ id: p.id }} label="Tirar" confirmMessage={`Tirar @${p.value} da lista? Ele também sai do Radar REC. Os vídeos ficam guardados.`} />}
                  </Card>
                </li>
              );
            })}
          </ul>
        ) : <Card className="self-start p-5 text-sm text-zinc-500">Nenhum perfil ainda.</Card>}
      </div>
    </>
  );
}
