"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { saveClient } from "@/app/(app)/clientes/actions";
import { CLIENT_SOURCES } from "@/lib/labels";
import { UFS } from "@/lib/validators";
import { Field, Input, Select, Textarea } from "./ui";
import { ActionForm, FormMessage, SubmitButton } from "./form-bits";

export type ClientValues = {
  id: string; type: "PF" | "PJ"; name: string; tradeName: string; document: string; email: string; phone: string; whatsapp: string;
  website: string; instagram: string; zipCode: string; street: string; number: string; complement: string; district: string;
  city: string; state: string; source: string; notes: string; ownerId: string; active: boolean;
};

export function ClientForm({ client, owners }: { client?: ClientValues; owners: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(saveClient, undefined);
  const [type, setType] = useState<"PF" | "PJ">(client?.type ?? "PJ");
  const e = state?.errors ?? {};
  const pj = type === "PJ";
  return (
    <ActionForm action={action} pending={pending} className="space-y-6">
      <FormMessage state={state} />
      {client && <input type="hidden" name="id" value={client.id} />}

      <fieldset className="flex gap-4">
        <legend className="mb-2 text-sm font-medium text-zinc-700 dark:text-zinc-300">Tipo</legend>
        {(["PJ", "PF"] as const).map((t) => (
          <label key={t} className="flex items-center gap-2 text-sm">
            <input type="radio" name="type" value={t} checked={type === t} onChange={() => setType(t)} className="accent-brand-600" />
            {t === "PJ" ? "Pessoa jurídica (empresa)" : "Pessoa física"}
          </label>
        ))}
      </fieldset>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="sm:col-span-2">
          <Field label={pj ? "Razão social" : "Nome completo"} htmlFor="name" error={e.name}><Input id="name" name="name" defaultValue={client?.name} required maxLength={160} /></Field>
        </div>
        <Field label={pj ? "CNPJ" : "CPF"} htmlFor="document" error={e.document}>
          <Input id="document" name="document" defaultValue={client?.document} inputMode="numeric" placeholder={pj ? "00.000.000/0000-00" : "000.000.000-00"} />
        </Field>
        {pj && (
          <div className="sm:col-span-2">
            <Field label="Nome fantasia" htmlFor="tradeName" error={e.tradeName}><Input id="tradeName" name="tradeName" defaultValue={client?.tradeName} maxLength={160} /></Field>
          </div>
        )}
        <Field label="Origem" htmlFor="source" error={e.source} hint="Como o cliente chegou até a produtora.">
          <Input id="source" name="source" list="client-sources" defaultValue={client?.source} maxLength={60} />
          <datalist id="client-sources">{CLIENT_SOURCES.map((s) => <option key={s} value={s} />)}</datalist>
        </Field>
      </section>

      <section className="grid gap-4 border-t border-zinc-200 pt-6 sm:grid-cols-2 lg:grid-cols-3 dark:border-zinc-800">
        <Field label="E-mail" htmlFor="email" error={e.email}><Input id="email" name="email" type="email" defaultValue={client?.email} /></Field>
        <Field label="Telefone" htmlFor="phone" error={e.phone}><Input id="phone" name="phone" defaultValue={client?.phone} inputMode="tel" placeholder="(00) 0000-0000" /></Field>
        <Field label="WhatsApp" htmlFor="whatsapp" error={e.whatsapp}><Input id="whatsapp" name="whatsapp" defaultValue={client?.whatsapp} inputMode="tel" placeholder="(00) 00000-0000" /></Field>
        <Field label="Instagram" htmlFor="instagram" error={e.instagram}><Input id="instagram" name="instagram" defaultValue={client?.instagram} placeholder="@perfil" maxLength={60} /></Field>
        <div className="sm:col-span-2">
          <Field label="Site" htmlFor="website" error={e.website}><Input id="website" name="website" defaultValue={client?.website} placeholder="www.exemplo.com.br" maxLength={200} /></Field>
        </div>
      </section>

      <section className="grid gap-4 border-t border-zinc-200 pt-6 sm:grid-cols-2 lg:grid-cols-6 dark:border-zinc-800">
        <div className="lg:col-span-1"><Field label="CEP" htmlFor="zipCode" error={e.zipCode}><Input id="zipCode" name="zipCode" defaultValue={client?.zipCode} inputMode="numeric" placeholder="00000-000" /></Field></div>
        <div className="lg:col-span-4"><Field label="Rua" htmlFor="street" error={e.street}><Input id="street" name="street" defaultValue={client?.street} maxLength={160} /></Field></div>
        <div className="lg:col-span-1"><Field label="Número" htmlFor="number" error={e.number}><Input id="number" name="number" defaultValue={client?.number} maxLength={20} /></Field></div>
        <div className="lg:col-span-2"><Field label="Complemento" htmlFor="complement" error={e.complement}><Input id="complement" name="complement" defaultValue={client?.complement} maxLength={80} /></Field></div>
        <div className="lg:col-span-2"><Field label="Bairro" htmlFor="district" error={e.district}><Input id="district" name="district" defaultValue={client?.district} maxLength={80} /></Field></div>
        <div className="lg:col-span-1"><Field label="Cidade" htmlFor="city" error={e.city}><Input id="city" name="city" defaultValue={client?.city} maxLength={80} /></Field></div>
        <div className="lg:col-span-1">
          <Field label="UF" htmlFor="state" error={e.state}>
            <Select id="state" name="state" defaultValue={client?.state ?? ""}>
              <option value="">—</option>
              {UFS.map((u) => <option key={u} value={u}>{u}</option>)}
            </Select>
          </Field>
        </div>
      </section>

      <section className="grid gap-4 border-t border-zinc-200 pt-6 sm:grid-cols-2 lg:grid-cols-3 dark:border-zinc-800">
        <Field label="Responsável na produtora" htmlFor="ownerId" error={e.ownerId}>
          <Select id="ownerId" name="ownerId" defaultValue={client?.ownerId ?? ""}>
            <option value="">Sem responsável</option>
            {owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </Select>
        </Field>
        <Field label="Status" htmlFor="active">
          <Select id="active" name="active" defaultValue={String(client?.active ?? true)}>
            <option value="true">Ativo</option>
            <option value="false">Inativo</option>
          </Select>
        </Field>
        <div className="sm:col-span-2 lg:col-span-3">
          <Field label="Observações" htmlFor="notes" error={e.notes}><Textarea id="notes" name="notes" defaultValue={client?.notes} rows={3} maxLength={4000} /></Field>
        </div>
      </section>

      <div className="flex gap-2">
        <SubmitButton>Salvar cliente</SubmitButton>
        <Link href={client ? `/clientes/${client.id}` : "/clientes"} className="inline-flex h-9 items-center px-3 text-sm text-zinc-600 hover:underline">Cancelar</Link>
      </div>
    </ActionForm>
  );
}
