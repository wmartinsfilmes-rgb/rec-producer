import Link from "next/link";
import { requirePermission } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { PerfilForm } from "@/components/marketing/perfil-form";
import { discoveryConfigured } from "@/lib/instagram-discovery";
import { clientOptions } from "../clients";

export const metadata = { title: "Novo perfil" };

export default async function NovoPerfilPage() {
  await requirePermission("marketing", "criar");
  const clients = await clientOptions();
  return (
    <>
      <PageHeader eyebrow="Método REC" title="Novo perfil" description={<Link href="/marketing/metodo-rec/perfis" className="text-brand-600 hover:underline">← Perfis</Link>} />
      <Card className="mx-auto max-w-3xl p-5">
        {clients.length ? <PerfilForm clients={clients} discovery={discoveryConfigured()} /> : (
          <p className="text-sm text-zinc-500">Todos os clientes já têm perfil, ou ainda não há clientes. <Link href="/clientes/novo" className="text-brand-600 hover:underline">Cadastrar cliente</Link></p>
        )}
      </Card>
    </>
  );
}
