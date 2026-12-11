"use client";

import Link from "next/link";
import { Brl } from "@/components/finance/money-cell";
import { useActionState } from "react";
import { importSpreadsheet } from "@/app/(app)/financeiro/actions";
import { MONTHS } from "@/lib/finance";
import { Alert, Button, Field, Input, tdClass, thClass } from "../ui";
import { ActionForm, FormMessage } from "../form-bits";

export function ImportForm() {
  const [state, action, pending] = useActionState(importSpreadsheet, undefined);
  const p = state?.preview;
  const years = p ? [...new Set(p.months.map((m) => m.year))] : [];
  return (
    <ActionForm action={action} pending={pending} className="space-y-4">
      <FormMessage state={state} />
      {state?.imported && (
        <p className="text-sm">Veja o resultado em <Link className="font-medium text-brand-700 underline" href="/financeiro">Financeiro</Link>.</p>
      )}
      <Field label="Planilha de controle (.xlsx)" htmlFor="file" error={state?.errors?.file} hint="Uma aba por mês com o nome “Mês Ano” (ex.: Março 2026). Até 5 MB.">
        <Input id="file" name="file" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" required className="py-1.5" />
      </Field>
      {!p && <Button type="submit" disabled={pending}>{pending ? "Lendo…" : "Ler planilha e conferir"}</Button>}

      {p && !state?.imported && (
        <div className="space-y-4">
          <Alert tone="info">
            {p.fileName}: {p.rows} linhas, que viram {p.rows} receitas{p.costs ? ` e ${p.costs} custos ligados` : ""}. Nada foi gravado ainda.
            {p.accounts.length > 0 && <> Contas encontradas: {p.accounts.join(", ")}.</>}
          </Alert>
          {p.alreadyImported && <Alert>Este mesmo arquivo já foi importado em {new Date(p.alreadyImported).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}. Desfaça a importação anterior antes de importar de novo.</Alert>}
          {years.map((y) => {
            const ms = p.months.filter((m) => m.year === y);
            const sum = (k: "revenue" | "cost") => ms.reduce((s, m) => s + m[k], 0);
            return (
              <div key={y} className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
                <table className="w-full min-w-[480px]">
                  <thead className="bg-zinc-50 dark:bg-zinc-800/50"><tr><th className={thClass}>{y}</th><th className={thClass}>Linhas</th><th className={`${thClass} text-right`}>Total fat</th><th className={`${thClass} text-right`}>Total cust</th><th className={`${thClass} text-right`}>Saldo</th></tr></thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {ms.map((m) => (
                      <tr key={m.month}><td className={tdClass}>{MONTHS[m.month - 1]}</td><td className={tdClass}>{m.rows}</td><td className={`${tdClass} text-right tabular-nums`}><Brl cents={m.revenue} /></td><td className={`${tdClass} text-right tabular-nums`}><Brl cents={m.cost} /></td><td className={`${tdClass} text-right tabular-nums`}><Brl cents={m.revenue - m.cost} /></td></tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t border-zinc-200 font-semibold dark:border-zinc-700"><tr><td className={tdClass} colSpan={2}>Total {y}</td><td className={`${tdClass} text-right tabular-nums`}><Brl cents={sum("revenue")} /></td><td className={`${tdClass} text-right tabular-nums`}><Brl cents={sum("cost")} /></td><td className={`${tdClass} text-right tabular-nums`}><Brl cents={sum("revenue") - sum("cost")} /></td></tr></tfoot>
                </table>
              </div>
            );
          })}
          {p.warnings.length > 0 && (
            <details className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm dark:border-amber-900 dark:bg-amber-950/40">
              <summary className="cursor-pointer font-medium">{p.warnings.length} linha(s) com observação, confira antes de confirmar</summary>
              <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto">
                {p.warnings.map((w) => <li key={`${w.sheet}-${w.line}`}><strong>{w.sheet}, linha {w.line}</strong> ({w.description || "sem descrição"}): {w.warnings.join("; ")}</li>)}
              </ul>
            </details>
          )}
          <p className="text-sm text-zinc-600">Linhas com data já passada entram como pagas/recebidas; as futuras entram em aberto. Clientes não são criados automaticamente: o nome fica na descrição.</p>
          {!p.alreadyImported && <Button type="submit" name="confirm" value="1" disabled={pending}>{pending ? "Importando…" : `Confirmar e importar ${p.rows} linhas`}</Button>}
        </div>
      )}
    </ActionForm>
  );
}
