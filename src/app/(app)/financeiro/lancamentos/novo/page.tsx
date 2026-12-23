import { db } from "@/lib/db";
import { MONTHS, entryText, todayBR } from "@/lib/finance";
import { entryFormOptions } from "@/lib/finance-options";
import { requirePermission } from "@/lib/session";
import { toDateInput } from "@/lib/validators";
import { Card, PageHeader } from "@/components/ui";
import { EntryForm } from "@/components/finance/entry-form";

export const metadata = { title: "Novo lançamento" };

export default async function NewEntryPage({ searchParams }: { searchParams: Promise<{ competencia?: string; tipo?: string; custoDe?: string; cliente?: string }> }) {
  await requirePermission("financeiro", "criar");
  const sp = await searchParams;
  const today = todayBR();
  const competence = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.competencia ?? "") ? sp.competencia! : toDateInput(today).slice(0, 7);
  const parent = sp.custoDe ? await db.financialEntry.findFirst({ where: { id: sp.custoDe, type: "RECEITA", deletedAt: null } }) : null;
  const opts = await entryFormOptions();
  const comp = parent ? `${parent.competenceYear}-${String(parent.competenceMonth).padStart(2, "0")}` : competence;
  const [y, m] = comp.split("-").map(Number);
  return (
    <>
      <PageHeader title={parent ? "Novo custo do trabalho" : "Novo lançamento"} description={`Entra em ${MONTHS[m - 1]} de ${y}. Você pode mudar o mês de referência abaixo.`} />
      <Card className="p-5">
        <EntryForm
          values={{
            type: parent || sp.tipo === "DESPESA" ? "DESPESA" : "RECEITA", description: "", clientId: parent?.clientId ?? (sp.cliente ?? ""), counterparty: "", amount: "",
            competence: comp, dueDate: "", paidAt: "", accountId: "", categoryId: "", invoiceIssued: "", parentId: parent?.id ?? "", notes: "",
          }}
          parentLabel={parent ? entryText(parent.description) : undefined}
          backHref={parent ? `/financeiro/lancamentos/${parent.id}` : `/financeiro/${y}/${m}`}
          canSave
          today={toDateInput(today)}
          {...opts}
        />
      </Card>
    </>
  );
}
