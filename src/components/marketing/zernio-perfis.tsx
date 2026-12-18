"use client";

import { useActionState, useState } from "react";
import { KeyRound, RefreshCw, Trash2 } from "lucide-react";
import { addPerfilZernio, disconnectInstagram, syncNow, trocarChaveZernio } from "@/app/(app)/marketing/instagram/actions";
import { Field, Input } from "../ui";
import { ActionForm, FormMessage, SubmitButton } from "../form-bits";

/** Cadastro de um perfil: cliente + chave de API do Zernio desse cliente. */
export function NovoPerfilZernio({ clients, temProdutora }: { clients: { id: string; label: string }[]; temProdutora: boolean }) {
  const [state, action, pending] = useActionState(addPerfilZernio, undefined);
  const e = state?.errors ?? {};
  return (
    <ActionForm key={state?.nonce} action={action} pending={pending} className="space-y-4">
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Cliente" htmlFor="zp-client" error={e.cliente} hint="Escreva o nome. Se já existir em Clientes, o perfil fica ligado a ele; se não, o nome fica só no Marketing, sem entrar na lista de Clientes.">
          <Input id="zp-client" name="cliente" required maxLength={200} autoComplete="off" list="zp-clientes" placeholder="Nome do cliente" />
          <datalist id="zp-clientes">
            {!temProdutora && <option value="REC Producer" />}
            {clients.map((c) => <option key={c.id} value={c.label} />)}
          </datalist>
        </Field>
        <Field label="Chave de API do Zernio" htmlFor="zp-chave" error={e.chave} hint="No Zernio do cliente: Settings > API keys. Fica guardada criptografada.">
          <Input id="zp-chave" name="chave" type="password" required autoComplete="off" spellCheck={false} placeholder="Cole a chave aqui" />
        </Field>
      </div>
      <SubmitButton pendingText="Conferindo a chave…">Cadastrar perfil</SubmitButton>
    </ActionForm>
  );
}

/** Ações de um perfil na lista: atualizar, trocar chave, remover. */
export function PerfilZernioAcoes({ accountId, username }: { accountId: string; username: string }) {
  const [s1, sync, p1] = useActionState(syncNow, undefined);
  const [s2, troca, p2] = useActionState(trocarChaveZernio, undefined);
  const [s3, remove, p3] = useActionState(disconnectInstagram, undefined);
  const [trocando, setTrocando] = useState(false);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap justify-end gap-2">
        <ActionForm action={sync} pending={p1}><input type="hidden" name="accountId" value={accountId} /><SubmitButton variant="secondary" pendingText="Atualizando…"><RefreshCw className="size-4" />Atualizar</SubmitButton></ActionForm>
        <button type="button" onClick={() => setTrocando((v) => !v)} className="inline-flex h-9 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900"><KeyRound className="size-4" />Trocar chave</button>
        <ActionForm action={remove} pending={p3} confirmMessage={`Remover o perfil @${username}? Os números e publicações guardados dele serão apagados do sistema (os posts planejados continuam). A conta no Zernio não é mexida.`}>
          <input type="hidden" name="accountId" value={accountId} />
          <SubmitButton variant="secondary" pendingText="…"><Trash2 className="size-4" />Remover</SubmitButton>
        </ActionForm>
      </div>
      {trocando && (
        <ActionForm key={s2?.nonce} action={troca} pending={p2} className="flex justify-end gap-2">
          <input type="hidden" name="accountId" value={accountId} />
          <Input name="chave" type="password" required autoComplete="off" spellCheck={false} placeholder="Nova chave do Zernio" aria-label={`Nova chave do Zernio de @${username}`} className="max-w-xs" />
          <SubmitButton pendingText="Conferindo…">Salvar</SubmitButton>
        </ActionForm>
      )}
      <div className="flex justify-end"><FormMessage state={s1 ?? s2 ?? s3} /></div>
    </div>
  );
}
