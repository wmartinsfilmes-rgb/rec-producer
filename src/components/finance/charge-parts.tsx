"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";
import { checkCharge, createCharge, generateBoleto } from "@/app/(app)/financeiro/actions";
import { Field, Input, Select } from "../ui";
import { ActionForm, FormMessage, SubmitButton } from "../form-bits";

/** Botão que copia um texto (link de pagamento, Pix copia e cola). */
export function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 2000);
      }}
      className="inline-flex h-9 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900"
    >
      {done ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}
      {done ? "Copiado" : label}
    </button>
  );
}

const linkBtn = "inline-flex h-9 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900";

/** Quadro "Cobrança no Asaas" da tela do lançamento a receber. */
export function ChargePanel({
  id, paid, configured, canEdit, invoiceUrl, boletoUrl, pix, statusLabel, missing,
}: {
  id: string; paid: boolean; configured: boolean; canEdit: boolean; invoiceUrl: string | null; boletoUrl: string | null; pix: string | null; statusLabel: string | null; missing: string | null;
}) {
  const [genState, gen, genPending] = useActionState(generateBoleto, undefined);
  const [chkState, chk, chkPending] = useActionState(checkCharge, undefined);
  const has = !!(invoiceUrl || boletoUrl);

  if (!has) {
    if (paid) return <p className="text-sm text-zinc-500">Recebido sem cobrança pelo Asaas.</p>;
    if (!configured) return <p className="text-sm text-zinc-500">O Asaas ainda não foi ligado ao sistema. Quando a chave for colada no Cloudflare, aparece aqui o botão para gerar boleto e Pix.</p>;
    if (!canEdit) return <p className="text-sm text-zinc-500">Sem cobrança gerada.</p>;
    return (
      <div className="space-y-3">
        <p className="text-sm text-zinc-600">Gera no Asaas um boleto com QR Code Pix para o cliente pagar. Você recebe o link para mandar por WhatsApp ou e-mail.</p>
        {missing ? <p className="text-sm text-amber-700">{missing}</p> : (
          <ActionForm action={gen} pending={genPending} className="space-y-2">
            <input type="hidden" name="id" value={id} />
            <SubmitButton pendingText="Gerando no Asaas…">Gerar boleto e Pix</SubmitButton>
            <FormMessage state={genState?.ok ? undefined : genState} />
          </ActionForm>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3 text-sm">
      {statusLabel && <p>Situação no Asaas: <strong>{statusLabel}</strong></p>}
      {paid && chkState?.ok && <FormMessage state={chkState} />}
      <div className="flex flex-wrap gap-2">
        {invoiceUrl && <CopyButton text={invoiceUrl} label="Copiar link de pagamento" />}
        {pix && <CopyButton text={pix} label="Copiar Pix copia e cola" />}
      </div>
      <div className="flex flex-wrap gap-2">
        {invoiceUrl && <a href={invoiceUrl} target="_blank" rel="noopener noreferrer" className={linkBtn}>Página de pagamento<ExternalLink className="size-3.5" /></a>}
        {boletoUrl && <a href={boletoUrl} target="_blank" rel="noopener noreferrer" className={linkBtn}>Boleto em PDF<ExternalLink className="size-3.5" /></a>}
      </div>
      <p className="text-xs text-zinc-500">O link de pagamento abre a página do Asaas onde o cliente escolhe boleto ou Pix.{!pix && " O Pix copia e cola aparece quando a conta do Asaas tem chave Pix cadastrada."}</p>
      {canEdit && configured && !paid && (
        <ActionForm action={chk} pending={chkPending} className="space-y-2">
          <input type="hidden" name="id" value={id} />
          <SubmitButton variant="secondary" pendingText="Conferindo…">Conferir pagamento no Asaas</SubmitButton>
          <FormMessage state={chkState} />
        </ActionForm>
      )}
    </div>
  );
}

type Opt = { id: string; name: string; hasDocument: boolean };

/** Formulário da nova cobrança: cliente, descrição, valor e vencimento. */
export function ChargeForm({ clients, clientId, today }: { clients: Opt[]; clientId: string; today: string }) {
  const [state, action, pending] = useActionState(createCharge, undefined);
  const [client, setClient] = useState(clientId);
  const e = state?.errors ?? {};
  const sel = clients.find((c) => c.id === client);
  return (
    <ActionForm action={action} pending={pending} className="space-y-4">
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field label="Cliente" htmlFor="clientId" error={e.clientId}>
            <Select id="clientId" name="clientId" value={client} onChange={(ev) => setClient(ev.target.value)} required>
              <option value="">Escolha o cliente</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}{c.hasDocument ? "" : " (sem CPF/CNPJ)"}</option>)}
            </Select>
          </Field>
          {sel && !sel.hasDocument && (
            <p className="mt-1 text-sm text-amber-700">Este cliente não tem CPF/CNPJ, que o Asaas exige. <Link href={`/clientes/${sel.id}/editar`} className="underline">Completar a ficha</Link>.</p>
          )}
        </div>
        <div className="sm:col-span-2">
          <Field label="Descrição" htmlFor="description" error={e.description} hint="Aparece para o cliente no boleto. Ex.: Vídeo institucional, parcela de dezembro">
            <Input id="description" name="description" required maxLength={200} />
          </Field>
        </div>
        <Field label="Valor (R$)" htmlFor="amount" error={e.amount}>
          <Input id="amount" name="amount" inputMode="decimal" placeholder="0,00" required />
        </Field>
        <Field label="Vencimento" htmlFor="dueDate" error={e.dueDate}>
          <Input id="dueDate" name="dueDate" type="date" min={today} required />
        </Field>
      </div>
      <p className="text-sm text-zinc-500">Ao gerar, o sistema cria a conta a receber no Financeiro (conta Asaas, mês do vencimento) e o boleto com Pix no Asaas.</p>
      <div className="flex gap-2">
        <SubmitButton pendingText="Gerando no Asaas…">Gerar cobrança</SubmitButton>
        <Link href="/financeiro/a-receber" className="inline-flex h-9 items-center px-3 text-sm text-zinc-600 hover:underline">Voltar</Link>
      </div>
    </ActionForm>
  );
}
