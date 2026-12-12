"use client";

import { useActionState } from "react";
import { Ban, Inbox, MailOpen, RotateCcw, Trash2 } from "lucide-react";
import { deleteEmailForever, markEmailUnread, moveEmail } from "@/app/(app)/email/actions";
import type { FolderKey } from "@/lib/email-account";
import { Button } from "./ui";
import { ActionForm, FormMessage } from "./form-bits";

/** Barra de ações de uma mensagem, como no Gmail. Excluir manda para a Lixeira; apagar de vez só de dentro dela. */
export function EmailActions({ uid, folder, canEdit, canDelete }: { uid: number; folder: FolderKey; canEdit: boolean; canDelete: boolean }) {
  const [moveState, move, movePending] = useActionState(moveEmail, undefined);
  const [delState, del, delPending] = useActionState(deleteEmailForever, undefined);
  const [unreadState, unread, unreadPending] = useActionState(markEmailUnread, undefined);
  const hidden = (
    <>
      <input type="hidden" name="uid" value={uid} />
      <input type="hidden" name="pasta" value={folder} />
    </>
  );
  const pending = movePending || delPending || unreadPending;
  const moveTo = (to: FolderKey, label: string, icon: React.ReactNode, confirmMessage?: string) => (
    <ActionForm action={move} pending={movePending} confirmMessage={confirmMessage}>
      {hidden}
      <input type="hidden" name="para" value={to} />
      <Button type="submit" variant="secondary" disabled={pending}>{icon}{label}</Button>
    </ActionForm>
  );
  return (
    <div className="mb-4 space-y-2">
      <div className="flex flex-wrap items-center gap-2" data-testid="acoes-email">
        {folder === "lixeira" ? (
          <>
            {canEdit && moveTo("entrada", "Restaurar para a Entrada", <RotateCcw className="size-4" />)}
            {canDelete && (
              <ActionForm action={del} pending={delPending} confirmMessage="Excluir este e-mail PARA SEMPRE? Ele some do Titan e não dá para recuperar.">
                {hidden}
                <Button type="submit" variant="danger" disabled={pending}><Trash2 className="size-4" />Excluir para sempre</Button>
              </ActionForm>
            )}
          </>
        ) : (
          <>
            {canDelete && moveTo("lixeira", "Excluir", <Trash2 className="size-4" />, "Mover este e-mail para a Lixeira? Dá para restaurar depois.")}
            {canEdit && folder === "spam" && moveTo("entrada", "Não é spam", <Inbox className="size-4" />)}
            {canEdit && folder !== "spam" && folder !== "enviados" && folder !== "rascunhos" && moveTo("spam", "Marcar como spam", <Ban className="size-4" />)}
          </>
        )}
        <ActionForm action={unread} pending={unreadPending}>
          {hidden}
          <Button type="submit" variant="ghost" disabled={pending}><MailOpen className="size-4" />Marcar como não lida</Button>
        </ActionForm>
      </div>
      <FormMessage state={moveState ?? delState ?? unreadState} />
    </div>
  );
}
