import Link from "next/link";
import { emailAddress, emailConfigured } from "@/lib/email-account";
import { can, requirePermission } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { EmailComposer } from "@/components/email-composer";
import { composerData } from "../data";

export const metadata = { title: "Escrever e-mail" };

export default async function NewEmailPage({ searchParams }: { searchParams: Promise<{ para?: string }> }) {
  const direct = emailConfigured();
  const me = await requirePermission("email", direct ? "criar" : "ver");
  const [{ recipients, templates }, { para }] = await Promise.all([composerData(), searchParams]);
  return (
    <>
      <PageHeader
        title="Escrever e-mail"
        description={<>{direct ? <>Sai de {emailAddress()} · </> : null}<Link href="/email" className="text-brand-600 hover:underline">← Caixa de entrada</Link></>}
      />
      <Card className="max-w-3xl p-5">
        <EmailComposer recipients={recipients} templates={templates} canLog={can(me, "clientes", "editar")} direct={direct} initialTo={para ?? ""} />
      </Card>
    </>
  );
}
