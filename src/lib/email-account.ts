import "server-only";
import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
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
export type FullMessage = InboxItem & { to: string; text: string; attachments: string[]; messageId: string | null };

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
      attachments: parsed.attachments.map((a) => a.filename || "anexo"),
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
    }),
  };
}

/** E-mails automáticos do sistema (convite, redefinição de senha), saindo do endereço da REC. */
export async function sendSystemMail(mail: { to: string; subject: string; text: string; html: string }) {
  const { cfg, transport } = smtpTransport();
  await transport.sendMail({ from: { name: cfg.name, address: cfg.user }, ...mail });
}

/** Envia pelo SMTP da conta e guarda uma cópia na pasta Enviados (quando o provedor tiver). */
export async function sendFromAccount(mail: { to: string; subject: string; text: string; inReplyTo?: string | null }) {
  const { cfg, transport } = smtpTransport();
  const message = {
    from: { name: cfg.name, address: cfg.user },
    to: mail.to,
    subject: mail.subject,
    text: mail.text,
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
