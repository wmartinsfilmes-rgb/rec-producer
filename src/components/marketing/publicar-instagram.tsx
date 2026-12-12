"use client";

import { useActionState } from "react";
import { CalendarClock, RefreshCw, Send, X } from "lucide-react";
import { cancelarNoInstagram, conferirNoInstagram, enviarAoInstagram } from "@/app/(app)/marketing/instagram/actions";
import { ActionForm, FormMessage, SubmitButton } from "../form-bits";

/** Botões do post: publicar agora, agendar para a data do post, conferir e cancelar o agendamento. */
export function PublicarInstagram({ id, situacao, quando, podeAgendar, canEdit }: { id: string; situacao: string | null; quando: string | null; podeAgendar: boolean; canEdit: boolean }) {
  const [s1, enviar, p1] = useActionState(enviarAoInstagram, undefined);
  const [s2, conferir, p2] = useActionState(conferirNoInstagram, undefined);
  const [s3, cancelar, p3] = useActionState(cancelarNoInstagram, undefined);
  const enviado = situacao && !["failed", "cancelled"].includes(situacao);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {canEdit && !enviado && (
          <>
            <ActionForm action={enviar} pending={p1} confirmMessage="Publicar este post no Instagram agora?">
              <input type="hidden" name="id" value={id} /><input type="hidden" name="modo" value="agora" />
              <SubmitButton pendingText="Enviando…"><Send className="size-4" />Publicar agora</SubmitButton>
            </ActionForm>
            {podeAgendar && (
              <ActionForm action={enviar} pending={p1} confirmMessage={`Agendar este post no Instagram para ${quando}?`}>
                <input type="hidden" name="id" value={id} /><input type="hidden" name="modo" value="agendar" />
                <SubmitButton variant="secondary" pendingText="Agendando…"><CalendarClock className="size-4" />Agendar no Instagram</SubmitButton>
              </ActionForm>
            )}
          </>
        )}
        {enviado && situacao !== "published" && (
          <ActionForm action={conferir} pending={p2}>
            <input type="hidden" name="id" value={id} />
            <SubmitButton variant="secondary" pendingText="Conferindo…"><RefreshCw className="size-4" />Conferir agora</SubmitButton>
          </ActionForm>
        )}
        {canEdit && situacao === "scheduled" && (
          <ActionForm action={cancelar} pending={p3} confirmMessage="Cancelar o agendamento no Instagram? O post continua no sistema.">
            <input type="hidden" name="id" value={id} />
            <SubmitButton variant="secondary" pendingText="Cancelando…"><X className="size-4" />Cancelar agendamento</SubmitButton>
          </ActionForm>
        )}
      </div>
      <FormMessage state={s1 ?? s2 ?? s3} />
    </div>
  );
}
