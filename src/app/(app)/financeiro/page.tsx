import { redirect } from "next/navigation";
import { todayBR } from "@/lib/finance";
import { requirePermission } from "@/lib/session";

export default async function FinanceIndex() {
  await requirePermission("financeiro", "ver");
  redirect(`/financeiro/${todayBR().getUTCFullYear()}`);
}
