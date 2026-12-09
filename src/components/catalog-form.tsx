"use client";

import Link from "next/link";
import { useActionState } from "react";
import { saveCatalogItem } from "@/app/(app)/comercial/actions";
import { CATALOG_KIND_LABELS } from "@/lib/labels";
import { Field, Input, Select, Textarea } from "./ui";
import { ActionForm, FormMessage, SubmitButton } from "./form-bits";

export function CatalogForm({ item, canSave }: { item?: { id: string; kind: string; name: string; description: string; unit: string; unitPrice: string; active: boolean }; canSave: boolean }) {
  const [state, action, pending] = useActionState(saveCatalogItem, undefined);
  const e = state?.errors ?? {};
  return (
    <ActionForm action={action} pending={pending} className="space-y-4">
      <FormMessage state={state} />
      {item && <input type="hidden" name="id" value={item.id} />}
      <fieldset disabled={!canSave} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2"><Field label="Nome" htmlFor="name" error={e.name}><Input id="name" name="name" defaultValue={item?.name} required maxLength={120} /></Field></div>
        <Field label="Tipo" htmlFor="kind" error={e.kind}>
          <Select id="kind" name="kind" defaultValue={item?.kind ?? "SERVICO"}>
            {Object.entries(CATALOG_KIND_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
        <Field label="Status" htmlFor="active">
          <Select id="active" name="active" defaultValue={String(item?.active ?? true)}>
            <option value="true">Ativo</option>
            <option value="false">Inativo</option>
          </Select>
        </Field>
        <Field label="Preço padrão (R$)" htmlFor="unitPrice" error={e.unitPrice}><Input id="unitPrice" name="unitPrice" defaultValue={item?.unitPrice} inputMode="decimal" placeholder="0,00" required /></Field>
        <Field label="Unidade" htmlFor="unit" error={e.unit} hint="Ex.: vídeo, hora, diária, un"><Input id="unit" name="unit" defaultValue={item?.unit ?? "un"} required maxLength={20} /></Field>
        <div className="sm:col-span-2 lg:col-span-4"><Field label="Descrição" htmlFor="description" error={e.description}><Textarea id="description" name="description" defaultValue={item?.description} rows={3} maxLength={1000} /></Field></div>
      </fieldset>
      {canSave && (
        <div className="flex gap-2">
          <SubmitButton>Salvar</SubmitButton>
          <Link href="/comercial/catalogo" className="inline-flex h-9 items-center px-3 text-sm text-zinc-600 hover:underline">Voltar</Link>
        </div>
      )}
    </ActionForm>
  );
}
