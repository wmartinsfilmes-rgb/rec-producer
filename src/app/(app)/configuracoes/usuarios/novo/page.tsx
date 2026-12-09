import { db } from "@/lib/db";
import { requirePermission } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { InviteForm } from "./invite-form";

export const metadata = { title: "Convidar usuário" };

export default async function NewUserPage() {
  await requirePermission("configuracoes", "criar");
  const roles = await db.role.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });
  return (
    <>
      <PageHeader title="Convidar usuário" description="A pessoa recebe um e-mail com um link para criar a própria senha." />
      <Card className="max-w-xl p-6"><InviteForm roles={roles} /></Card>
    </>
  );
}
