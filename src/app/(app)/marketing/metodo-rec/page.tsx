import Link from "next/link";
import { db } from "@/lib/db";
import { formatDuracao, funilLabels } from "@/lib/roteiro";
import { can, requirePermission } from "@/lib/session";
import { formatDateTime } from "@/lib/utils";
import { Card, PageHeader } from "@/components/ui";
import { MetodoTabs } from "./tabs";

export const metadata = { title: "Método REC" };
const nf = new Intl.NumberFormat("pt-BR");

type Para = { perfil: { client: { name: string; tradeName: string | null } } | null; instagramAccount: { username: string; client: { name: string; tradeName: string | null } | null } | null };
/** Para quem é o roteiro: "@perfil · Cliente" (ou só o cliente, nos roteiros antigos). */
function para(r: Para) {
  const c = r.perfil?.client ?? r.instagramAccount?.client;
  const nome = c ? c.tradeName || c.name : r.instagramAccount ? "REC Producer" : "";
  return [r.instagramAccount && `@${r.instagramAccount.username}`, nome].filter(Boolean).join(" · ");
}

export default async function MetodoRecPage() {
  const me = await requirePermission("marketing", "ver");
  const roteiros = await db.roteiro.findMany({ where: { deletedAt: null }, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, title: true, durationSec: true, funnels: true, words: true, createdAt: true, perfil: { select: { client: { select: { name: true, tradeName: true } } } }, instagramAccount: { select: { username: true, client: { select: { name: true, tradeName: true } } } } } });
  return (
    <>
      <PageHeader eyebrow="Marketing" title="Método REC" description="Roteiros com as estruturas de retenção da REC e o Radar do que está viralizando."
        actions={can(me, "marketing", "criar") ? <Link href="/marketing/metodo-rec/roteiros/novo" className="inline-flex h-9 items-center rounded-lg bg-accent-600 px-4 text-sm font-medium text-white hover:bg-accent-700">Novo roteiro</Link> : undefined} />
      <MetodoTabs active="roteiros" />
      <Card>
        {roteiros.length ? (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {roteiros.map((r) => (
              <li key={r.id}>
                <Link href={`/marketing/metodo-rec/roteiros/${r.id}`} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-900">
                  <span className="font-medium">{r.title}</span>
                  <span className="text-sm text-zinc-500">{para(r) ? `${para(r)} · ` : ""}{funilLabels(r.funnels)} · {formatDuracao(r.durationSec)} · {nf.format(r.words)} palavras · {formatDateTime(r.createdAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-5 text-sm text-zinc-500">Nenhum roteiro ainda. Clique em Novo roteiro para criar o primeiro.</p>
        )}
      </Card>
    </>
  );
}
