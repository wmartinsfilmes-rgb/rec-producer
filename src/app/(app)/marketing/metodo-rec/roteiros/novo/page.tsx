import Link from "next/link";
import { db } from "@/lib/db";
import { iaConfigured } from "@/lib/ia";
import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/ui";
import { RoteiroForm } from "@/components/marketing/roteiro-form";

export const metadata = { title: "Novo roteiro" };

export default async function NovoRoteiroPage({ searchParams }: { searchParams: Promise<{ perfil?: string }> }) {
  await requirePermission("marketing", "criar");
  const sp = await searchParams;
  const ps = await db.perfilConteudo.findMany({ where: { client: { deletedAt: null } }, include: { client: { select: { name: true, tradeName: true } } } });
  const perfis = ps.map((p) => ({ id: p.id, label: `${p.client.tradeName || p.client.name}${p.instagram ? ` (${p.instagram})` : ""}` })).sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
  return (
    <>
      <PageHeader eyebrow="Método REC" title="Novo roteiro" description={<Link href="/marketing/metodo-rec" className="text-brand-600 hover:underline">← Roteiros</Link>} />
      <RoteiroForm ia={iaConfigured()} perfis={perfis} perfilInicial={perfis.some((p) => p.id === sp.perfil) ? sp.perfil : undefined} />
    </>
  );
}
