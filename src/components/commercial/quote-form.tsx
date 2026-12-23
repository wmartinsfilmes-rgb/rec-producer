"use client";

import Link from "next/link";
import { useActionState, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Plus, X } from "lucide-react";
import { saveQuote } from "@/app/(app)/comercial/actions";
import { findClientByName } from "@/lib/client-name";
import { centsToInput, parseBRL, valorPorExtenso } from "@/lib/money";
import { addDays } from "@/lib/quote-text";
import { cn } from "@/lib/utils";
import { Alert, Card, Field, Select } from "../ui";
import { ActionForm, FormMessage, SubmitButton } from "../form-bits";
import { A4Fit, A4Sheet } from "./a4-document";
import { S } from "./a4-style";
import { Dot } from "./quote-sheet";

type Opt = { id: string; name: string };
type ClientOpt = Opt & { tradeName: string | null };
type Catalog = Opt & { unitPrice: number };
type Row = { key: number; catalogItemId: string; description: string };
export type QuoteValues = {
  id?: string; clientName: string; title: string; issueDate: string; validDays: string; investment: string; paymentTerms: string; notes: string; sellerId: string;
  items: Omit<Row, "key">[];
};

let seq = 0;
const row = (description = "", catalogItemId = ""): Row => ({ key: ++seq, description, catalogItemId });

// Campo com cara de texto da folha: só aparece o fundo ao passar o mouse ou digitar.
const editable = "rounded-[1mm] bg-[#2f5aa8]/[0.06] outline-none transition-colors placeholder:text-black/35 hover:bg-[#2f5aa8]/[0.12] focus:bg-[#2f5aa8]/[0.12] focus:ring-1 focus:ring-[#2f5aa8]/50";

/** Área de texto que cresce junto com o conteúdo e quebra linha como no PDF. */
function GrowText({ label, value, onChange, className, ...rest }: {
  label: string; value: string; onChange: (v: string) => void; className?: string; name?: string; id?: string; placeholder?: string; maxLength?: number; onKeyDown?: (e: KeyboardEvent<HTMLTextAreaElement>) => void;
}) {
  const shared = "col-start-1 row-start-1 w-full whitespace-pre-wrap break-words";
  return (
    <div className={cn("grid", className)}>
      <span aria-hidden className={cn(shared, "invisible")}>{value + " "}</span>
      <textarea {...rest} aria-label={label} rows={1} value={value} onChange={(e) => onChange(e.target.value)} className={cn(shared, editable, "resize-none overflow-hidden p-0 [font:inherit] [letter-spacing:inherit] [text-transform:inherit] placeholder:normal-case")} />
    </div>
  );
}

const Erro = ({ children }: { children: ReactNode }) => (children ? <p role="alert" className="text-[9pt] font-normal normal-case leading-[5mm] text-red-700">{children}</p> : null);

/** Editor do orçamento: a própria folha A4, com cada texto editável no lugar. */
export function QuoteForm({ values, clients, sellers, catalog, backHref }: { values: QuoteValues; clients: ClientOpt[]; sellers: Opt[]; catalog: Catalog[]; backHref: string }) {
  const [state, action, pending] = useActionState(saveQuote, undefined);
  const [clientName, setClientName] = useState(values.clientName);
  const [title, setTitle] = useState(values.title);
  const [rows, setRows] = useState<Row[]>(() => (values.items.length ? values.items : [{ description: "", catalogItemId: "" }]).map((i) => row(i.description, i.catalogItemId)));
  const [investment, setInvestment] = useState(values.investment);
  const [notes, setNotes] = useState(values.notes);
  const [terms, setTerms] = useState(values.paymentTerms);
  const [issueDate, setIssueDate] = useState(values.issueDate);
  const [days, setDays] = useState(values.validDays);
  const list = useRef<HTMLDivElement>(null);
  const e = state?.errors ?? {};
  const cents = parseBRL(investment);
  const isNew = clientName.trim().length > 1 && !findClientByName(clients, clientName);

  const focusItem = (index: number) => setTimeout(() => list.current?.querySelectorAll("textarea")[Math.max(0, index)]?.focus());
  const insert = (index: number, r = row()) => { setRows((rs) => rs.toSpliced(index, 0, r)); focusItem(index); };
  const remove = (key: number) => setRows((rs) => (rs.length > 1 ? rs.filter((r) => r.key !== key) : [row()]));
  const itemKeys = (ev: KeyboardEvent<HTMLTextAreaElement>, i: number, r: Row) => {
    if (ev.key === "Enter") { ev.preventDefault(); insert(i + 1); }
    if (ev.key === "Backspace" && !r.description && rows.length > 1) { ev.preventDefault(); remove(r.key); focusItem(i - 1); }
  };
  const addFromCatalog = (id: string) => {
    const c = catalog.find((x) => x.id === id);
    if (!c) return;
    // Aproveita a linha vazia, se houver, e soma o preço do catálogo ao investimento.
    setRows((rs) => [...rs.filter((r) => r.description.trim()), row(c.name, c.id)]);
    if (c.unitPrice) setInvestment(centsToInput((cents ?? 0) + c.unitPrice));
  };
  const itemsJson = JSON.stringify(rows.filter((r) => r.description.trim()).map((r) => ({ description: r.description, catalogItemId: r.catalogItemId || null })));

  return (
    <ActionForm action={action} pending={pending} className="space-y-4">
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <input type="hidden" name="items" value={itemsJson} />
      <input type="hidden" name="validUntil" value={addDays(issueDate, days)} />
      <Card className="z-10 mx-auto sm:sticky sm:top-[4.5rem] flex max-w-[210mm] flex-wrap items-end gap-3 p-3">
        <div className="min-w-40 flex-1">
          <Field label="Vendedor (não sai na folha)" htmlFor="sellerId" error={e.sellerId}>
            <Select id="sellerId" name="sellerId" defaultValue={values.sellerId}>
              <option value="">Nenhum</option>
              {sellers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
        </div>
        {catalog.length > 0 && (
          <div className="min-w-40 flex-1">
            <Field label="Adicionar do catálogo (soma o preço)" htmlFor="catalogo">
              <Select id="catalogo" value="" onChange={(ev) => addFromCatalog(ev.target.value)}>
                <option value="">Escolha…</option>
                {catalog.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
          </div>
        )}
        <div className="flex items-center gap-2">
          <Link href={backHref} className="px-2 text-sm text-zinc-600 hover:underline">Voltar</Link>
          <SubmitButton>Salvar orçamento</SubmitButton>
        </div>
      </Card>
      <div className="mx-auto max-w-[210mm] space-y-2">
        <FormMessage state={state} />
        {Object.keys(e).length > 0 && <Alert tone="error">Confira os campos marcados em vermelho na folha.</Alert>}
      </div>

      <A4Fit>
        <A4Sheet>
          <div className={S.att}>
            <span>Att</span><span>-</span>
            <div className="grid min-w-[60mm] max-w-full">
              <span aria-hidden className="invisible col-start-1 row-start-1 overflow-hidden whitespace-pre uppercase">{clientName + " "}</span>
              <input name="clientName" aria-label="Cliente" list="orcamento-clientes" autoComplete="off" maxLength={160} size={1} value={clientName} onChange={(ev) => setClientName(ev.target.value)}
                placeholder="Escreva o nome do cliente" className={cn(editable, "col-start-1 row-start-1 w-full p-0 uppercase [font:inherit] [letter-spacing:inherit] placeholder:normal-case [&::-webkit-calendar-picker-indicator]:hidden!")} />
              <datalist id="orcamento-clientes">{clients.map((c) => <option key={c.id} value={c.tradeName ?? c.name} />)}</datalist>
            </div>
          </div>
          <Erro>{e.clientName}</Erro>
          {/* Aviso só do editor; a margem negativa serve para não empurrar o texto da folha. */}
          {!e.clientName && isNew && <p className="-mb-[5mm] text-[8.5pt] leading-[5mm] text-[#2f5aa8]">Cliente novo: será cadastrado em Clientes ao salvar.</p>}

          <div className={S.title}>
            <GrowText label="Título" name="title" value={title} onChange={(v) => setTitle(v.replace(/\n/g, " "))} maxLength={160} placeholder="O que será feito. Ex.: 2 vídeos de até 1 minuto." onKeyDown={(ev) => { if (ev.key === "Enter") ev.preventDefault(); }} />
            <Erro>{e.title}</Erro>
          </div>

          <div ref={list} className={S.itemFirst}>
            {rows.map((r, i) => (
              <div key={r.key} className={cn(S.item, "group")}>
                <Dot />
                <GrowText label={`Item ${i + 1}`} value={r.description} maxLength={300} placeholder="Escreva o item" onKeyDown={(ev) => itemKeys(ev, i, r)}
                  onChange={(v) => setRows((rs) => rs.map((x) => (x.key === r.key ? { ...x, description: v.replace(/\n/g, " ") } : x)))} />
                <button type="button" onClick={() => remove(r.key)} aria-label={`Remover item ${i + 1}`} title="Remover" className="absolute -right-[8mm] top-0 flex size-[6mm] items-center justify-center rounded text-black/40 hover:bg-red-50 hover:text-red-700"><X className="size-4" /></button>
              </div>
            ))}
          </div>
          {/* Fica no espaço em branco antes do Investimento, sem empurrar o texto da folha. */}
          <div className="relative h-0">
            <button type="button" onClick={() => insert(rows.length)} className="absolute left-0 top-0 inline-flex items-center gap-1 rounded px-1 text-[10pt] text-[#2f5aa8] hover:bg-[#2f5aa8]/10"><Plus className="size-4" />Adicionar item</button>
          </div>
          <Erro>{e.items}</Erro>

          <p className={S.investTitle}>Investimento:</p>
          <div className={cn(S.invest, "flex flex-wrap items-baseline gap-x-[1.4mm]")}>
            <span>R$</span>
            <span className="grid min-w-[12mm]">
              <span aria-hidden className="invisible col-start-1 row-start-1 whitespace-pre">{investment || "0,00"}</span>
              <input name="investment" aria-label="Investimento" value={investment} size={1} inputMode="decimal" placeholder="0,00" onChange={(ev) => setInvestment(ev.target.value)}
                onBlur={() => { if (cents != null) setInvestment(centsToInput(cents)); }} className={cn(editable, "col-start-1 row-start-1 w-full p-0 [font:inherit]")} />
            </span>
            {cents != null && cents >= 0 && <span data-testid="por-extenso">({valorPorExtenso(cents)}).</span>}
          </div>
          <Erro>{e.investment}</Erro>

          <p className={S.notesTitle}>Observações:</p>
          <GrowText label="Observações" name="notes" value={notes} onChange={setNotes} maxLength={4000} placeholder="Observações para o cliente" className={S.notes} />
          <Erro>{e.notes}</Erro>
          <div className={S.termsFirst}>
            <GrowText label="Pagamento e prazo" name="paymentTerms" value={terms} onChange={setTerms} maxLength={500} placeholder="Forma de Pagamento e prazo de entrega" className={S.terms} />
            <Erro>{e.paymentTerms}</Erro>
          </div>

          <div className={cn(S.date, "flex flex-wrap items-baseline gap-x-[1.2mm]")}>
            <input type="date" name="issueDate" aria-label="Data" value={issueDate} onChange={(ev) => setIssueDate(ev.target.value)} className={cn(editable, "p-0 [font:inherit]")} />
            <span>- Orçamento válido para</span>
            <input aria-label="Dias de validade" value={days} inputMode="numeric" maxLength={3} onChange={(ev) => setDays(ev.target.value.replace(/\D/g, ""))} className={cn(editable, "w-[7mm] p-0 text-center [font:inherit]")} />
            <span>{days === "1" ? "dia" : "dias"}.</span>
          </div>
          <Erro>{e.issueDate ?? e.validUntil}</Erro>
        </A4Sheet>
      </A4Fit>
    </ActionForm>
  );
}
