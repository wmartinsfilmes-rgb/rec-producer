import Link from "next/link";
import { requirePermission } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { PerfilForm } from "@/components/marketing/perfil-form";
import { discoveryConfigured } from "@/lib/instagram-discovery";
import { perfilIgOptions } from "../clients";

export const metadata = { title: "Novo perfil" };

export default async function NovoPerfilPage() {
  await requirePermission("marketing", "criar");
  const perfis = await perfilIgOptions();
  const livres = perfis.some((p) => !p.disabled);
  return (
    <>
      <PageHeader eyebrow="Método REC" title="Novo perfil" description={<Link href="/marketing/metodo-rec/perfis" className="text-brand-600 hover:underline">← Perfis</Link>} />
      <Card className="mx-auto max-w-3xl p-5">
        {livres ? <PerfilForm perfis={perfis} discovery={discoveryConfigured()} /> : (
          <p className="text-sm text-zinc-500">Todos os perfis do Instagram já têm perfil no Método REC, ou ainda não há perfis cadastrados. <Link href="/marketing/instagram/perfis" className="text-brand-600 hover:underline">Cadastrar perfil do Instagram</Link></p>
        )}
      </Card>
    </>
  );
}
