import Link from "next/link";
import { db } from "@/lib/db";
import { clienteDoMarketing } from "@/lib/marketing-options";
import { can, requirePermission } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { MetodoTabs } from "../tabs";

export const metadata = { title: "Perfis · Método REC" };

export default async function PerfisPage() {
  const me = await requirePermission("marketing", "ver");
  const perfis = await db.perfilConteudo.findMany({
    where: { client: clienteDoMarketing },
    include: { client: { select: { name: true, tradeName: true } }, _count: { select: { roteiros: { where: { deletedAt: null } } } } },
    orderBy: { client: { name: "asc" } },
  });
  return (
    <>
      <PageHeader eyebrow="Marketing" title="Método REC" description="Perfis dos clientes para quem a IA escreve os roteiros."
        actions={can(me, "marketing", "criar") ? <Link href="/marketing/metodo-rec/perfis/novo" className="inline-flex h-9 items-center rounded-lg bg-accent-600 px-4 text-sm font-medium text-white hover:bg-accent-700">Novo perfil</Link> : undefined} />
      <MetodoTabs active="perfis" />
      <Card>
        {perfis.length ? (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800" aria-label="Perfis">
            {perfis.map((p) => (
              <li key={p.id}>
                <Link href={`/marketing/metodo-rec/perfis/${p.id}`} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-900">
                  <span className="font-medium">{p.client.tradeName || p.client.name}{p.instagram && <span className="ml-2 text-sm font-normal text-zinc-500">{p.instagram}</span>}</span>
                  <span className="text-sm text-zinc-500">{p.niche} · {p._count.roteiros} {p._count.roteiros === 1 ? "roteiro" : "roteiros"}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-5 text-sm text-zinc-500">Nenhum perfil ainda. Clique em Novo perfil e escolha um cliente cadastrado em Clientes.</p>
        )}
      </Card>
    </>
  );
}
