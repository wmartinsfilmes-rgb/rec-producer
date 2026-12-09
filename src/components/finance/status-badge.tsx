import { entryStatus } from "@/lib/finance";
import { Badge } from "@/components/ui";

export function StatusBadge({ entry, today }: { entry: { type: "RECEITA" | "DESPESA"; paidAt: Date | null; dueDate: Date | null }; today?: Date }) {
  const st = entryStatus(entry, today);
  if (st === "PAGO") return <Badge tone="green">{entry.type === "RECEITA" ? "Recebido" : "Pago"}</Badge>;
  if (st === "VENCIDO") return <Badge tone="red">Vencido</Badge>;
  return <Badge>Em aberto</Badge>;
}
