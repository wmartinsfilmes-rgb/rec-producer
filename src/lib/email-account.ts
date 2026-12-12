import "server-only";
import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import tls from "node:tls";
import nodemailer from "nodemailer";

/**
 * Conta de e-mail da REC (well@recproducer.com.br, no Titan; serve qualquer provedor com IMAP/SMTP).
 * No ar (Cloudflare), usuário e servidores ficam em "vars" no wrangler.jsonc e a senha EMAIL_SENHA é um
 * segredo que o próprio Wellington cola no painel. No computador, tudo vem do .env:
 *   EMAIL_USUARIO, EMAIL_SENHA, EMAIL_IMAP_HOST, EMAIL_SMTP_HOST
 *   opcionais: EMAIL_IMAP_PORTA (993), EMAIL_SMTP_PORTA (465), EMAIL_NOME, EMAIL_SEGURO (sim|nao, só "nao" em testes)
 */
function config() {
  const user = process.env.EMAIL_USUARIO?.trim();
  const pass = process.env.EMAIL_SENHA;
  const imapHost = process.env.EMAIL_IMAP_HOST?.trim();
  const smtpHost = process.env.EMAIL_SMTP_HOST?.trim();
  if (!user || !pass || !imapHost || !smtpHost) return null;
  const secure = process.env.EMAIL_SEGURO !== "nao";
  return {
    user,
    pass,
    name: process.env.EMAIL_NOME?.trim() || "REC Producer",
    secure,
    imap: { host: imapHost, port: Number(process.env.EMAIL_IMAP_PORTA) || (secure ? 993 : 143) },
    smtp: { host: smtpHost, port: Number(process.env.EMAIL_SMTP_PORTA) || (secure ? 465 : 25) },
  };
}

export const emailConfigured = () => config() !== null;
export const emailAddress = () => config()?.user ?? null;

export type InboxItem = { uid: number; fromName: string; fromAddress: string; subject: string; date: string | null; seen: boolean };
export type FullMessage = InboxItem & {
  to: string;
  text: string;
  /** HTML original (sem scripts), com as imagens embutidas no e-mail já convertidas. Exibido só dentro de iframe isolado. */
  html: string | null;
  /** Anexos para baixar; index é a posição no e-mail (usada em getAttachment). */
  attachments: { index: number; name: string; size: number }[];
  messageId: string | null;
};

export type OutgoingAttachment = { filename: string; content: Buffer; contentType?: string };

/** Pastas da conta, no estilo do Gmail. O caminho real de cada uma vem do servidor (Titan: INBOX, Sent, Drafts, Spam, Trash). */
export const FOLDERS = [
  { key: "entrada", label: "Entrada" },
  { key: "enviados", label: "Enviados" },
  { key: "rascunhos", label: "Rascunhos" },
  { key: "spam", label: "Spam" },
  { key: "lixeira", label: "Lixeira" },
] as const;
export type FolderKey = (typeof FOLDERS)[number]["key"];
export const isFolderKey = (v: unknown): v is FolderKey => FOLDERS.some((f) => f.key === v);
export const folderLabel = (k: FolderKey) => FOLDERS.find((f) => f.key === k)!.label;

const SPECIAL: Record<Exclude<FolderKey, "entrada">, { use: string; name: RegExp }> = {
  enviados: { use: "\\Sent", name: /^(inbox[./])?(sent|enviad|itens enviados)/i },
  rascunhos: { use: "\\Drafts", name: /^(inbox[./])?(drafts?|rascunho)/i },
  spam: { use: "\\Junk", name: /^(inbox[./])?(spam|junk|lixo eletr)/i },
  lixeira: { use: "\\Trash", name: /^(inbox[./])?(trash|lixeira|deleted|bin|itens exclu)/i },
};

async function connect() {
  const cfg = config();
  if (!cfg) throw new Error("E-mail não configurado.");
  const client = new ImapFlow({
    host: cfg.imap.host,
    port: cfg.imap.port,
    secure: cfg.secure,
    auth: { user: cfg.user, pass: cfg.pass },
    logger: false,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 30_000,
  });
  client.on("error", () => {}); // erros de socket viram rejeição de connect/fetch
  await client.connect();
  return client;
}

/** Caminho de cada pasta no servidor (null quando o provedor não tem aquela pasta). */
async function folderPaths(c: ImapFlow): Promise<Record<FolderKey, string | null>> {
  const boxes = await c.list();
  const out = { entrada: "INBOX" } as Record<FolderKey, string | null>;
  for (const [key, { use, name }] of Object.entries(SPECIAL) as [Exclude<FolderKey, "entrada">, (typeof SPECIAL)["spam"]][]) {
    out[key] = (boxes.find((b) => b.specialUse === use) ?? boxes.find((b) => name.test(b.path)))?.path ?? null;
  }
  return out;
}

async function withFolder<T>(key: FolderKey, fn: (c: ImapFlow) => Promise<T>): Promise<T> {
  const client = await connect();
  try {
    // a Entrada é sempre INBOX; as outras pastas dependem do provedor
    const path = key === "entrada" ? "INBOX" : (await folderPaths(client))[key];
    if (!path) throw new FolderMissingError(key);
    const lock = await client.getMailboxLock(path);
    try {
      return await fn(client);
    } finally {
      lock.release();
    }
  } finally {
    await client.logout().catch(() => {});
  }
}

export class FolderMissingError extends Error {
  constructor(public folder: FolderKey) {
    super(`A conta não tem a pasta ${folderLabel(folder)}.`);
  }
}

function toItem(m: { uid: number; envelope?: { from?: { name?: string; address?: string }[]; to?: { name?: string; address?: string }[]; subject?: string; date?: Date | string }; flags?: Set<string> }, useTo = false): InboxItem {
  const who = (useTo ? m.envelope?.to?.[0] : m.envelope?.from?.[0]) ?? m.envelope?.from?.[0];
  return {
    uid: m.uid,
    fromName: who?.name || who?.address || "",
    fromAddress: (who?.address ?? "").toLowerCase(),
    subject: m.envelope?.subject || "(sem assunto)",
    date: m.envelope?.date ? new Date(m.envelope.date).toISOString() : null,
    seen: m.flags?.has("\\Seen") ?? false,
  };
}

/** Últimas mensagens de uma pasta, mais novas primeiro. Em Enviados e Rascunhos, mostra o destinatário. */
export async function listMessages(folder: FolderKey = "entrada", limit = 30): Promise<{ items: InboxItem[]; total: number }> {
  return withFolder(folder, async (c) => {
    const total = c.mailbox ? c.mailbox.exists : 0;
    if (!total) return { items: [], total };
    const items: InboxItem[] = [];
    const useTo = folder === "enviados" || folder === "rascunhos";
    for await (const m of c.fetch(`${Math.max(1, total - limit + 1)}:*`, { envelope: true, flags: true, uid: true })) items.push(toItem(m, useTo));
    return { items: items.reverse(), total };
  });
}

/** Compatibilidade: últimas mensagens da Entrada. */
export async function listInbox(limit = 30): Promise<InboxItem[]> {
  return (await listMessages("entrada", limit)).items;
}

/** Abre uma mensagem e marca como lida. */
export async function readMessage(uid: number, folder: FolderKey = "entrada"): Promise<FullMessage | null> {
  return withFolder(folder, async (c) => {
    const dl = await c.download(String(uid), undefined, { uid: true }).catch(() => null);
    if (!dl?.content) return null;
    const parsed = await simpleParser(dl.content);
    await c.messageFlagsAdd(String(uid), ["\\Seen"], { uid: true }).catch(() => {});
    const from = parsed.from?.value[0];
    const to = Array.isArray(parsed.to) ? parsed.to.map((t) => t.text).join(", ") : (parsed.to?.text ?? "");
    return {
      uid,
      fromName: from?.name || from?.address || "",
      fromAddress: (from?.address ?? "").toLowerCase(),
      subject: parsed.subject || "(sem assunto)",
      date: parsed.date ? parsed.date.toISOString() : null,
      seen: true,
      to,
      text: (parsed.text ?? htmlToText(typeof parsed.html === "string" ? parsed.html : "")).trim(),
      html: typeof parsed.html === "string" ? displayHtml(parsed.html, parsed.attachments) : null,
      attachments: parsed.attachments
        .map((a, index) => ({ a, index }))
        .filter(({ a }) => !(a.related && a.cid && a.contentType?.startsWith("image/")))
        .map(({ a, index }) => ({ index, name: a.filename || "anexo", size: a.size ?? a.content?.length ?? 0 })),
      messageId: parsed.messageId ?? null,
    };
  });
}

/**
 * Move uma mensagem entre pastas (Excluir = para a Lixeira; Spam; Não é spam / Restaurar = para a Entrada).
 * Nada é apagado aqui.
 */
export async function moveMessage(uid: number, from: FolderKey, to: FolderKey) {
  if (from === to) return;
  const client = await connect();
  try {
    const paths = await folderPaths(client);
    const src = paths[from];
    const dst = paths[to];
    if (!src) throw new FolderMissingError(from);
    if (!dst) throw new FolderMissingError(to);
    const lock = await client.getMailboxLock(src);
    try {
      const r = await client.messageMove(String(uid), dst, { uid: true });
      if (!r) throw new Error("Mensagem não encontrada.");
    } finally {
      lock.release();
    }
  } finally {
    await client.logout().catch(() => {});
  }
}

/** Apaga de vez. Só vale para mensagens que já estão na Lixeira. */
export async function deleteForever(uid: number) {
  return withFolder("lixeira", async (c) => {
    const ok = await c.messageDelete(String(uid), { uid: true });
    if (!ok) throw new Error("Mensagem não encontrada.");
  });
}

/** Marca como não lida (volta a aparecer em negrito). */
export async function markUnread(uid: number, folder: FolderKey) {
  return withFolder(folder, async (c) => {
    await c.messageFlagsRemove(String(uid), ["\\Seen"], { uid: true });
  });
}

function smtpTransport() {
  const cfg = config();
  if (!cfg) throw new Error("E-mail não configurado.");
  return {
    cfg,
    transport: nodemailer.createTransport({
      host: cfg.smtp.host,
      port: cfg.smtp.port,
      secure: cfg.secure && cfg.smtp.port === 465,
      requireTLS: cfg.secure && cfg.smtp.port !== 465,
      ignoreTLS: !cfg.secure,
      auth: { user: cfg.user, pass: cfg.pass },
      connectionTimeout: 10_000,
      // nome usado no EHLO (no Workers não há nome de máquina, e "localhost" é recusado por alguns servidores)
      name: cfg.user.split("@")[1] || "localhost",
      // No Cloudflare Workers o nodemailer trocaria o nome do servidor pelo IP antes de abrir o TLS,
      // e o certificado (emitido para smtp.titan.email) não confere com o IP. Aqui a conexão TLS é
      // aberta direto pelo nome, como a do IMAP.
      ...(isWorkers && cfg.secure && cfg.smtp.port === 465
        ? {
            getSocket: (_o: unknown, cb: (err: Error | null, s?: { connection: tls.TLSSocket; secured: boolean }) => void) => {
              const socket = tls.connect({ host: cfg.smtp.host, port: cfg.smtp.port, servername: cfg.smtp.host });
              let done = false;
              socket.once("secureConnect", () => { if (!done) { done = true; cb(null, { connection: socket, secured: true }); } });
              socket.once("error", (e) => { if (!done) { done = true; cb(e); } });
            },
          }
        : {}),
    } as Parameters<typeof nodemailer.createTransport>[0]),
  };
}

const isWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

/** E-mails automáticos do sistema (convite, redefinição de senha), saindo do endereço da REC. */
export async function sendSystemMail(mail: { to: string; subject: string; text: string; html: string }) {
  const { cfg, transport } = smtpTransport();
  await transport.sendMail({ from: { name: cfg.name, address: cfg.user }, ...mail });
}

/** Um anexo de uma mensagem recebida, para download (não marca como lida). */
export async function getAttachment(uid: number, index: number, folder: FolderKey = "entrada") {
  return withFolder(folder, async (c) => {
    const dl = await c.download(String(uid), undefined, { uid: true }).catch(() => null);
    if (!dl?.content) return null;
    const a = (await simpleParser(dl.content)).attachments[index];
    if (!a) return null;
    return { filename: a.filename || "anexo", contentType: a.contentType || "application/octet-stream", content: a.content };
  });
}

/** Envia pelo SMTP da conta e guarda uma cópia na pasta Enviados (quando o provedor tiver). */
export async function sendFromAccount(mail: { to: string; subject: string; text: string; inReplyTo?: string | null; attachments?: OutgoingAttachment[] }) {
  const { cfg, transport } = smtpTransport();
  const message = {
    from: { name: cfg.name, address: cfg.user },
    to: mail.to,
    subject: mail.subject,
    text: mail.text,
    ...(mail.attachments?.length ? { attachments: mail.attachments } : {}),
    ...(mail.inReplyTo ? { inReplyTo: mail.inReplyTo, references: mail.inReplyTo } : {}),
  };
  await transport.sendMail(message);
  // cópia em Enviados: melhor esforço, não impede o envio
  try {
    const raw = await nodemailer.createTransport({ streamTransport: true, buffer: true }).sendMail(message);
    await withSentFolder(async (c, path) => {
      await c.append(path, raw.message as Buffer, ["\\Seen"]);
    });
  } catch {}
}

async function withSentFolder(fn: (c: ImapFlow, path: string) => Promise<void>) {
  const c = await connect();
  try {
    const sent = (await folderPaths(c)).enviados;
    if (sent) await fn(c, sent);
  } finally {
    await c.logout().catch(() => {});
  }
}

const MAX_HTML = 1_500_000; // e-mails maiores aparecem só como texto
const MAX_INLINE = 3_000_000; // soma das imagens embutidas convertidas

type InlinePart = { cid?: string; contentType?: string; content?: Buffer; related?: boolean };

/**
 * Prepara o HTML do e-mail para exibição. A segurança de verdade vem do iframe com sandbox (sem scripts,
 * sem acesso ao sistema) e da regra de conteúdo que bloqueia tudo de fora; aqui só se tira o que não
 * deve nem chegar lá e se trocam as imagens "cid:" (anexadas ao próprio e-mail) por imagens embutidas.
 */
export function displayHtml(html: string, parts: InlinePart[] = []): string | null {
  if (!html.trim() || html.length > MAX_HTML) return null;
  const cids = new Map<string, string>();
  let budget = MAX_INLINE;
  for (const p of parts) {
    if (!p.cid || !p.content || !p.contentType?.startsWith("image/") || p.content.length > budget) continue;
    budget -= p.content.length;
    cids.set(p.cid.replace(/^<|>$/g, "").toLowerCase(), `data:${p.contentType};base64,${p.content.toString("base64")}`);
  }
  return html
    .replace(/<script[\s\S]*?<\/script\s*>/gi, "")
    .replace(/<(script|iframe|frame|frameset|object|embed|applet|base|meta|link)\b[^>]*>/gi, "")
    .replace(/<\/(iframe|frameset|object|applet)\s*>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/cid:([^"'\s)>]+)/gi, (m, id: string) => cids.get(id.toLowerCase()) ?? m);
}

export function htmlToText(html: string) {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n");
}
