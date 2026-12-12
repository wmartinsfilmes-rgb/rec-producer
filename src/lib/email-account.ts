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

async function withInbox<T>(fn: (c: ImapFlow) => Promise<T>): Promise<T> {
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
  const lock = await client.getMailboxLock("INBOX");
  try {
    return await fn(client);
  } finally {
    lock.release();
    await client.logout().catch(() => {});
  }
}

/** Últimas mensagens da caixa de entrada, mais novas primeiro. */
export async function listInbox(limit = 30): Promise<InboxItem[]> {
  return withInbox(async (c) => {
    const exists = c.mailbox ? c.mailbox.exists : 0;
    if (!exists) return [];
    const items: InboxItem[] = [];
    for await (const m of c.fetch(`${Math.max(1, exists - limit + 1)}:*`, { envelope: true, flags: true, uid: true })) {
      const from = m.envelope?.from?.[0];
      items.push({
        uid: m.uid,
        fromName: from?.name || from?.address || "",
        fromAddress: (from?.address ?? "").toLowerCase(),
        subject: m.envelope?.subject || "(sem assunto)",
        date: m.envelope?.date ? new Date(m.envelope.date).toISOString() : null,
        seen: m.flags?.has("\\Seen") ?? false,
      });
    }
    return items.reverse();
  });
}

/** Abre uma mensagem (só o texto, sem HTML) e marca como lida. */
export async function readMessage(uid: number): Promise<FullMessage | null> {
  return withInbox(async (c) => {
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
export async function getAttachment(uid: number, index: number) {
  return withInbox(async (c) => {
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
  const cfg = config()!;
  const c = new ImapFlow({ host: cfg.imap.host, port: cfg.imap.port, secure: cfg.secure, auth: { user: cfg.user, pass: cfg.pass }, logger: false, connectionTimeout: 10_000 });
  c.on("error", () => {});
  await c.connect();
  try {
    const boxes = await c.list();
    const sent = boxes.find((b) => b.specialUse === "\\Sent") ?? boxes.find((b) => /^(inbox\.)?(sent|enviad)/i.test(b.path));
    if (sent) await fn(c, sent.path);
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
