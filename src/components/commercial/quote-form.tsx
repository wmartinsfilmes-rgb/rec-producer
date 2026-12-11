"use client";

import Link from "next/link";
import { Brl } from "@/components/finance/money-cell";
import { useActionState, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { saveQuote } from "@/app/(app)/comercial/actions";
import { centsToInput, lineTotal, parseBRL, parseQuantity } from "@/lib/money";
import { Button, Field, Input, Select, Textarea } from "../ui";
import { ActionForm, FormMessage, SubmitButton } from "../form-bits";

type Opt = { id: string; name: string };
type Catalog = Opt & { unit: string; unitPrice: number; description: string | null };
type Row = { key: number; catalogItemId: string; description: string; unit: string; quantity: string; unitPrice: string };
export type QuoteValues = {
  id?: string; clientId: string; title: string; issueDate: string; validUntil: string; discount: string; paymentTerms: string; notes: string; sellerId: string;
  items: Omit<Row, "key">[];
};

let seq = 0;
const blank = (): Row => ({ key: ++seq, catalogItemId: "", description: "", unit: "un", quantity: "1", unitPrice: "" });

export function QuoteForm({ values, clients, sellers, catalog, backHref }: { values: QuoteValues; clients: Opt[]; sellers: Opt[]; catalog: Catalog[]; backHref: string }) {
  const [state, action, pending] = useActionState(saveQuote, undefined);
  const [rows, setRows] = useState<Row[]>(() => (values.items.length ? values.items.map((i) => ({ ...i, key: ++seq })) : [blank()]));
  const [discount, setDiscount] = useState(values.discount);
  const e = state?.errors ?? {};

  const set = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const pick = (key: number, id: string) => {
    const c = catalog.find((x) => x.id === id);
    set(key, c ? { catalogItemId: c.id, description: c.name, unit: c.unit, unitPrice: centsToInput(c.unitPrice) } : { catalogItemId: "" });
  };
  const totals = useMemo(() => {
    const sub = rows.reduce((s, r) => s + lineTotal(parseQuantity(r.quantity) ?? 0, parseBRL(r.unitPrice) ?? 0), 0);
    const d = parseBRL(discount) ?? 0;
    return { sub, d, total: Math.max(0, sub - d) };
  }, [rows, discount]);
  const itemsJson = JSON.stringify(rows.map((r) => ({ description: r.description, unit: r.unit, quantity: r.quantity, unitPrice: r.unitPrice, catalogItemId: r.catalogItemId || null })));

  return (
    <ActionForm action={action} pending={pending} className="space-y-6">
      <FormMessage state={state} />
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <input type="hidden" name="items" value={itemsJson} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <Field label="Cliente" htmlFor="clientId" error={e.clientId}>
            <Select id="clientId" name="clientId" defaultValue={values.clientId} required>
              <option value="">Escolha…</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Título" htmlFor="title" error={e.title} hint="Ex.: Vídeo institucional 2027">
            <Input id="title" name="title" defaultValue={values.title} required maxLength={160} />
          </Field>
        </div>
        <Field label="Data" htmlFor="issueDate" error={e.issueDate}><Input id="issueDate" name="issueDate" type="date" defaultValue={values.issueDate} required /></Field>
        <Field label="Válido até" htmlFor="validUntil" error={e.validUntil}><Input id="validUntil" name="validUntil" type="date" defaultValue={values.validUntil} /></Field>
        <div className="sm:col-span-2">
          <Field label="Vendedor" htmlFor="sellerId" error={e.sellerId}>
            <Select id="sellerId" name="sellerId" defaultValue={values.sellerId}>
              <option value="">Nenhum</option>
              {sellers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
        </div>
      </div>

      <fieldset className="space-y-3">
        <legend className="mb-2 font-semibold">Itens</legend>
        {e.items && <p className="text-sm text-red-600" role="alert">{e.items}</p>}
        <div className="space-y-3">
          {rows.map((r, idx) => {
            const lt = lineTotal(parseQuantity(r.quantity) ?? 0, parseBRL(r.unitPrice) ?? 0);
            return (
              <div key={r.key} className="grid gap-2 rounded-lg border border-zinc-200 p-3 sm:grid-cols-12 dark:border-zinc-800">
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-xs text-zinc-500" htmlFor={`cat-${r.key}`}>Do catálogo</label>
                  <Select id={`cat-${r.key}`} value={r.catalogItemId} onChange={(ev) => pick(r.key, ev.target.value)}>
                    <option value="">Item livre</option>
                    {catalog.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </Select>
                </div>
                <div className="sm:col-span-8">
                  <label className="mb-1 block text-xs text-zinc-500" htmlFor={`desc-${r.key}`}>Descrição do item {idx + 1}</label>
                  <Input id={`desc-${r.key}`} value={r.description} onChange={(ev) => set(r.key, { description: ev.target.value })} maxLength={300} />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs text-zinc-500" htmlFor={`qty-${r.key}`}>Qtd.</label>
                  <Input id={`qty-${r.key}`} value={r.quantity} inputMode="decimal" onChange={(ev) => set(r.key, { quantity: ev.target.value })} />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs text-zinc-500" htmlFor={`unit-${r.key}`}>Unidade</label>
                  <Input id={`unit-${r.key}`} value={r.unit} maxLength={20} onChange={(ev) => set(r.key, { unit: ev.target.value })} />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-xs text-zinc-500" htmlFor={`price-${r.key}`}>Valor unitário (R$)</label>
                  <Input id={`price-${r.key}`} value={r.unitPrice} inputMode="decimal" placeholder="0,00" onChange={(ev) => set(r.key, { unitPrice: ev.target.value })} />
                </div>
                <div className="flex items-end justify-between gap-2 sm:col-span-5">
                  <p className="pb-2 text-sm">Total do item: <strong className="tabular-nums"><Brl cents={lt} /></strong></p>
                  {rows.length > 1 && (
                    <button type="button" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} className="rounded-md p-2 text-zinc-500 hover:bg-zinc-100 hover:text-red-600 dark:hover:bg-zinc-800" aria-label={`Remover item ${idx + 1}`}>
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <Button type="button" variant="secondary" onClick={() => setRows((rs) => [...rs, blank()])}><Plus className="size-4" />Adicionar item</Button>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-4">
          <Field label="Condições de pagamento" htmlFor="paymentTerms" error={e.paymentTerms} hint="Ex.: 50% na aprovação e 50% na entrega">
            <Textarea id="paymentTerms" name="paymentTerms" defaultValue={values.paymentTerms} rows={2} maxLength={500} />
          </Field>
          <Field label="Observações" htmlFor="notes" error={e.notes}><Textarea id="notes" name="notes" defaultValue={values.notes} rows={3} maxLength={4000} /></Field>
        </div>
        <div className="space-y-2 rounded-lg bg-zinc-50 p-4 text-sm dark:bg-zinc-800/50">
          <div className="flex justify-between"><span>Subtotal</span><span className="tabular-nums"><Brl cents={totals.sub} /></span></div>
          <Field label="Desconto (R$)" htmlFor="discount" error={e.discount}>
            <Input id="discount" name="discount" value={discount} onChange={(ev) => setDiscount(ev.target.value)} inputMode="decimal" placeholder="0,00" />
          </Field>
          <div className="flex justify-between border-t border-zinc-200 pt-2 text-base font-semibold dark:border-zinc-700"><span>Total</span><span className="tabular-nums" data-testid="quote-total"><Brl cents={totals.total} /></span></div>
        </div>
      </div>

      <div className="flex gap-2">
        <SubmitButton>Salvar orçamento</SubmitButton>
        <Link href={backHref} className="inline-flex h-9 items-center px-3 text-sm text-zinc-600 hover:underline">Voltar</Link>
      </div>
    </ActionForm>
  );
}
