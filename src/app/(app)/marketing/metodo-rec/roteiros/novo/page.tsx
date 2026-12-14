import Link from "next/link";
import { iaConfigured } from "@/lib/ia";
import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/ui";
import { RoteiroForm } from "@/components/marketing/roteiro-form";
import { roteiroAlvos } from "../../alvos";
import { parsePostUrl } from "@/lib/radar";

export const metadata = { title: "Novo roteiro" };

export default async function NovoRoteiroPage({ searchParams }: { searchParams: Promise<{ perfil?: string; ref?: string; radar?: string; link?: string; de?: string; narracao?: string }> }) {
  await requirePermission("marketing", "criar");
  const sp = await searchParams;
  const perfis = await roteiroAlvos();
  // ?perfil=<id do perfil de conteúdo> (botão "Novo roteiro" no perfil) ou ?perfil=ig:<id da conta>
  const inicial = perfis.find((p) => p.value === sp.perfil) ?? perfis.find((p) => p.perfilId && p.perfilId === sp.perfil);
  // ?ref=<link do Instagram> (botão "Modelar roteiro" do Radar REC): já entra como vídeo de referência.
  const referencia = sp.ref ? parsePostUrl(sp.ref)?.permalink : undefined;
  return (
    <>
      <PageHeader eyebrow="Método REC" title="Novo roteiro" description={<Link href="/marketing/metodo-rec" className="text-brand-600 hover:underline">← Roteiros</Link>} />
      <RoteiroForm ia={iaConfigured()} perfis={perfis} perfilInicial={inicial?.value} referencia={referencia} radarId={sp.radar?.slice(0, 40)} modeloLink={sp.link || sp.narracao ? { link: (sp.link ?? "").slice(0, 500), perfil: sp.de?.slice(0, 60), narracao: sp.narracao === "1" } : undefined} />
    </>
  );
}
