import { requireUser } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { ChangePasswordForm, NameForm } from "./forms";

export const metadata = { title: "Meu perfil" };

export default async function MyProfilePage() {
  const me = await requireUser();
  return (
    <>
      <PageHeader title="Meu perfil e senha" description={`${me.email} · ${me.roleName ?? "Sem perfil"}`} />
      <div className="grid max-w-4xl gap-6 md:grid-cols-2">
        <Card className="p-6"><h2 className="mb-4 font-semibold">Dados</h2><NameForm name={me.name} /></Card>
        <Card className="p-6"><h2 className="mb-4 font-semibold">Trocar senha</h2><ChangePasswordForm /></Card>
      </div>
    </>
  );
}
