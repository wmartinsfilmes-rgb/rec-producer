"use client";

import { useActionState, useState } from "react";
import { Copy, Link2, Link2Off, Lock, Pencil, RefreshCw } from "lucide-react";
import { alternarAlteracoesCliente, desligarLinkCliente, gerarLinkCliente } from "@/app/(app)/marketing/instagram/actions";
import { ActionForm, FormMessage, SubmitButton } from "../form-bits";
import { Button, Input } from "../ui";

/** Cartão do calendário: link só de leitura para o cliente acompanhar a pauta do mês, sem login. */
export function LinkCliente({ accountId, url, desde, podeAlterar }: { accountId: string; url: string | null; desde: string | null; podeAlterar: boolean }) {
  const [s1, gerar, p1] = useActionState(gerarLinkCliente, undefined);
  const [s2, desligar, p2] = useActionState(desligarLinkCliente, undefined);
  const [copiado, setCopiado] = useState<string | null>(null);
  const [s3, alternar, p3] = useActionState(alternarAlteracoesCliente, undefined);
  const [ultimo, setUltimo] = useState<1 | 2 | 3>(1);
  const alternarAgora = (fd: FormData) => { setUltimo(3); alternar(fd); };
  const gerarAgora = (fd: FormData) => { setUltimo(1); gerar(fd); };
  const desligarAgora = (fd: FormData) => { setUltimo(2); desligar(fd); };
  return (
    <div className="space-y-3" data-testid="link-cliente">
      {url ? (
        <>
          <Input readOnly value={url} aria-label="Link do cliente" onFocus={(e) => e.currentTarget.select()} />
          <Button type="button" className="w-full" onClick={() => navigator.clipboard.writeText(url).then(() => setCopiado(url))}>
            <Copy className="size-4" />{copiado === url ? "Copiado!" : "Copiar link"}
          </Button>
          {desde && <p className="text-xs text-zinc-500">Link ativo desde {desde}. O cliente vê só os posts com data deste perfil: legenda, fotos e vídeos.</p>}
          <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800" data-testid="alteracoes-cliente">
            <p className="text-sm font-medium">Alterações do cliente: {podeAlterar ? <span className="text-emerald-700">ligadas</span> : <span className="text-zinc-500">desligadas</span>}</p>
            <p className="mt-1 text-xs text-zinc-500">{podeAlterar ? "O cliente pode sugerir posts novos e mudar dia, hora e texto dos posts que ainda não foram enviados ao Instagram." : "O cliente só vê o calendário, sem mudar nada."}</p>
            <ActionForm action={alternarAgora} pending={p3} className="mt-2">
              <input type="hidden" name="accountId" value={accountId} />
              <input type="hidden" name="ligar" value={podeAlterar ? "0" : "1"} />
              <SubmitButton variant="secondary" pendingText="Salvando…">{podeAlterar ? <><Lock className="size-4" />Desligar alterações</> : <><Pencil className="size-4" />Ligar alterações</>}</SubmitButton>
            </ActionForm>
          </div>
          <div className="flex flex-wrap gap-2">
            <ActionForm action={gerarAgora} pending={p1} confirmMessage="Gerar um link novo? O link que você já mandou para o cliente para de abrir.">
              <input type="hidden" name="accountId" value={accountId} />
              <SubmitButton variant="secondary" pendingText="Gerando…"><RefreshCw className="size-4" />Gerar novo</SubmitButton>
            </ActionForm>
            <ActionForm action={desligarAgora} pending={p2} confirmMessage="Desligar o link? O cliente não vai mais conseguir abrir o calendário. Os posts não mudam.">
              <input type="hidden" name="accountId" value={accountId} />
              <SubmitButton variant="secondary" pendingText="Desligando…"><Link2Off className="size-4" />Desligar</SubmitButton>
            </ActionForm>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">Gere um link para o cliente ver, sem login e sem poder mudar nada, os posts previstos deste perfil mês a mês.</p>
          <ActionForm action={gerarAgora} pending={p1}>
            <input type="hidden" name="accountId" value={accountId} />
            <SubmitButton pendingText="Gerando…"><Link2 className="size-4" />Gerar link para o cliente</SubmitButton>
          </ActionForm>
        </>
      )}
      <FormMessage state={ultimo === 1 ? s1 : ultimo === 2 ? s2 : s3} />
    </div>
  );
}
