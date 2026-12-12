import { Card } from "@/components/ui";
import { ActionButton } from "@/components/action-buttons";
import { disconnectGoogle, syncGoogleNow } from "@/app/(app)/agenda/actions";

const fmt = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

/** Cartão do Google Agenda na tela da Agenda: conectar, sincronizar e desconectar. */
export function GoogleCard({ configured, conn, canEdit }: {
  configured: boolean;
  conn: { email: string; lastSyncAt: Date | null; lastSyncError: string | null } | null;
  canEdit: boolean;
}) {
  return (
    <Card className="p-4 text-sm" data-testid="google-agenda">
      <p className="eyebrow mb-2">Google Agenda</p>
      {!configured ? (
        <p className="text-xs text-zinc-500">
          Ainda não ligado. Falta cadastrar as chaves do Google (GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET) no Cloudflare. Depois disso aparece aqui o botão para conectar sua conta.
        </p>
      ) : !conn ? (
        <>
          <p className="mb-3 text-xs text-zinc-500">Conecte sua conta Google: o que você marcar aqui vai para o Google Agenda, e o que estiver no Google aparece aqui.</p>
          {canEdit ? (
            <a href="/api/google/conectar" className="inline-flex h-9 items-center rounded-lg bg-accent-600 px-3 text-sm font-medium text-white hover:bg-accent-700">Conectar Google Agenda</a>
          ) : (
            <p className="text-xs text-zinc-500">Peça para quem administra a Agenda conectar.</p>
          )}
        </>
      ) : (
        <>
          <p className="text-xs text-zinc-500">Conectado a <span className="font-medium text-zinc-800 dark:text-zinc-200">{conn.email}</span></p>
          <p className="mt-1 text-xs text-zinc-500">Última sincronização: {conn.lastSyncAt ? fmt.format(conn.lastSyncAt) : "ainda não"}</p>
          {conn.lastSyncError && <p className="mt-2 rounded-lg bg-red-50 p-2 text-xs text-red-700 dark:bg-red-950 dark:text-red-300">{conn.lastSyncError}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <ActionButton action={syncGoogleNow} fields={{}} label="Sincronizar agora" pendingText="Sincronizando…" />
            {canEdit && <ActionButton action={disconnectGoogle} fields={{}} label="Desconectar" variant="danger" confirmMessage="Desconectar o Google Agenda? Os compromissos continuam aqui no sistema." />}
          </div>
        </>
      )}
    </Card>
  );
}
