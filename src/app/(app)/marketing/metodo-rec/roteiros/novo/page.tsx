import Link from "next/link";
import { iaConfigured } from "@/lib/ia";
import { requirePermission } from "@/lib/session";
import { PageHeader } from "@/components/ui";
import { RoteiroForm } from "@/components/marketing/roteiro-form";

export const metadata = { title: "Novo roteiro" };

export default async function NovoRoteiroPage() {
  await requirePermission("marketing", "criar");
  return (
    <>
      <PageHeader eyebrow="Método REC" title="Novo roteiro" description={<Link href="/marketing/metodo-rec" className="text-brand-600 hover:underline">← Roteiros</Link>} />
      <RoteiroForm ia={iaConfigured()} />
    </>
  );
}
