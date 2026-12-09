import { requirePermission } from "@/lib/session";
import { OpenEntries } from "@/components/finance/open-entries";

export const metadata = { title: "Contas a pagar" };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; situacao?: string; conta?: string }> }) {
  const me = await requirePermission("financeiro", "ver");
  return <OpenEntries me={me} type="DESPESA" sp={await searchParams} basePath="/financeiro/a-pagar" />;
}
