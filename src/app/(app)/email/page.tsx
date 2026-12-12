import Link from "next/link";
import { Ban, FileText, Inbox, PenSquare, Send, Trash2 } from "lucide-react";
import { db } from "@/lib/db";
import { emailAddress, emailConfigured, FOLDERS, FolderMissingError, folderLabel, isFolderKey, listMessages, type FolderKey, type InboxItem } from "@/lib/email-account";
import { can, requirePermission } from "@/lib/session";
import { formatDateTime } from "@/lib/utils";
import { Alert, Badge, Button, Card, PageHeader } from "@/components/ui";
import { composerData } from "./data";
import { RefreshButton } from "@/components/refresh-button";

export const metadata = { title: "E-mail" };

const FOLDER_ICONS: Record<FolderKey, React.ReactNode> = {
  entrada: <Inbox className="size-4" />,
  enviados: <Send className="size-4" />,
  rascunhos: <FileText className="size-4" />,
  spam: <Ban className="size-4" />,
  lixeira: <Trash2 className="size-4" />,
};

const OK_MSG: Record<string, string> = {
  "movido-lixeira": "E-mail movido para a Lixeira. Para desfazer, abra a Lixeira e use Restaurar.",
  "movido-spam": "E-mail movido para o Spam.",
  "movido-entrada": "E-mail movido para a Entrada.",
  excluido: "E-mail excluído para sempre.",
};

const EMPTY: Record<FolderKey, string> = {
  entrada: "Caixa de entrada vazia.",
  enviados: "Nenhum e-mail enviado.",
  rascunhos: "Nenhum rascunho.",
  spam: "Nada no Spam.",
  lixeira: "A Lixeira está vazia.",
};

export default async function EmailPage({ searchParams }: { searchParams: Promise<{ pasta?: string; ok?: string }> }) {
  const me = await requirePermission("email", "ver");
  const direct = emailConfigured();
  const sp = await searchParams;
  const folder: FolderKey = isFolderKey(sp.pasta) ? sp.pasta : "entrada";
  const [{ byEmail }, recent, inbox] = await Promise.all([
    composerData(),
    db.interaction.findMany({ where: { type: "EMAIL" }, orderBy: { occurredAt: "desc" }, take: 10, include: { client: { select: { name: true, tradeName: true } } } }),
    direct ? listMessages(folder, 50).then((r) => r, (e) => ({ error: e instanceof FolderMissingError ? e.message : true })) : null,
  ]);
  const canSend = direct ? can(me, "email", "criar") : true;
  const recentCard = (
        <Card className="self-start">
          <h2 className="border-b border-zinc-200 px-5 py-3 font-medium dark:border-zinc-800">Últimos e-mails registrados</h2>
          {recent.length ? (
            <ul className="divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
              {recent.map((r) => (
                <li key={r.id} className="px-5 py-3">
                  <p className="font-medium">{r.client.tradeName ?? r.client.name} <span className="font-normal text-zinc-500">· {formatDateTime(r.occurredAt)}</span></p>
                  <p className="line-clamp-2 text-zinc-600 dark:text-zinc-400">{r.summary}</p>
                </li>
              ))}
            </ul>
          ) : <p className="p-5 text-sm text-zinc-500">Nenhum e-mail registrado ainda.</p>}
        </Card>
  );
  return (
    <>
      <PageHeader
        title="E-mail"
        description={direct ? `Conta ${emailAddress()}` : "Escreva para clientes e contatos e acompanhe o que foi enviado."}
        actions={canSend && <Link href="/email/novo"><Button><PenSquare className="size-4" />Escrever e-mail</Button></Link>}
      />
      {sp.ok && OK_MSG[sp.ok] && <div className="mb-4"><Alert tone="success">{OK_MSG[sp.ok]}</Alert></div>}
      <div className={direct ? "grid gap-6 lg:grid-cols-[190px_1fr]" : "grid gap-6 lg:grid-cols-[1.2fr_1fr]"}>
        {direct && (
          <nav aria-label="Pastas de e-mail" className="flex gap-1 overflow-x-auto lg:flex-col">
            {FOLDERS.map((f) => (
              <Link
                key={f.key}
                href={f.key === "entrada" ? "/email" : `/email?pasta=${f.key}`}
                aria-current={f.key === folder ? "page" : undefined}
                className={
                  f.key === folder
                    ? "flex shrink-0 items-center gap-2 rounded-lg bg-brand-50 px-3 py-2 text-sm font-medium text-brand-700 dark:bg-brand-950 dark:text-brand-300"
                    : "flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                }
              >
                {FOLDER_ICONS[f.key]}
                {f.label}
              </Link>
            ))}
          </nav>
        )}
        <div className="min-w-0 space-y-6">
          <Card className="p-0" data-testid="caixa-de-entrada">
            <div className="flex items-center justify-between border-b border-zinc-200 py-2 pl-5 pr-3 dark:border-zinc-800">
              <h2 className="flex items-center gap-2 font-medium"><span className="text-brand-600">{FOLDER_ICONS[folder]}</span>{folder === "entrada" ? "Caixa de entrada" : folderLabel(folder)}{inbox && "total" in inbox && inbox.total > inbox.items.length && <span className="text-xs font-normal text-zinc-500">últimos {inbox.items.length} de {inbox.total}</span>}</h2>
              {inbox && <RefreshButton label="Atualizar caixa de entrada" />}
            </div>
            {!inbox ? (
              <p className="p-5 text-sm text-zinc-600 dark:text-zinc-400">
                A caixa de entrada aparece aqui quando a conta de e-mail da REC estiver conectada (falta cadastrar a senha do e-mail, EMAIL_SENHA, no painel do Cloudflare). Até lá, o botão Escrever e-mail abre o seu programa de e-mail com tudo preenchido.
              </p>
            ) : "error" in inbox ? (
              <p className="p-5 text-sm text-red-600">{typeof inbox.error === "string" ? inbox.error : "Não consegui abrir esta pasta agora. Tente atualizar em alguns segundos."}</p>
            ) : inbox.items.length ? (
              <ul className="divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
                {inbox.items.map((m) => <InboxRow key={m.uid} m={m} folder={folder} client={byEmail.get(m.fromAddress)?.clientName} />)}
              </ul>
            ) : (
              <p className="p-5 text-sm text-zinc-500">{EMPTY[folder]}</p>
            )}
          </Card>
          {direct && recentCard}
        </div>
        {!direct && recentCard}
      </div>
    </>
  );
}

function InboxRow({ m, folder, client }: { m: InboxItem; folder: FolderKey; client?: string }) {
  return (
    <li data-email-uid={m.uid}>
      <Link href={folder === "entrada" ? `/email/m/${m.uid}` : `/email/m/${m.uid}?pasta=${folder}`} className="block px-5 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-900">
        <div className="flex items-center justify-between gap-3">
          <p className={m.seen ? "truncate" : "truncate font-semibold"}>{folder === "enviados" || folder === "rascunhos" ? `Para: ${m.fromName}` : m.fromName}</p>
          <span className="shrink-0 text-xs text-zinc-500">{m.date ? formatDateTime(new Date(m.date)) : ""}</span>
        </div>
        <div className="mt-0.5 flex items-center gap-2">
          <p className={m.seen ? "truncate text-zinc-600 dark:text-zinc-400" : "truncate font-medium"}>{m.subject}</p>
          {client && <Badge tone="brand">{client}</Badge>}
        </div>
      </Link>
    </li>
  );
}
