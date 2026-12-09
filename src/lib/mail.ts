import "server-only";

type Mail = { to: string; subject: string; html: string; text: string };

/**
 * O e-mail é opcional. Sem RESEND_API_KEY e MAIL_FROM, convites e redefinições de senha
 * viram um link que o administrador copia e envia (WhatsApp etc.).
 * MAIL_TRANSPORT=console (testes) imprime o e-mail no terminal.
 */
export const mailEnabled = () => process.env.MAIL_TRANSPORT === "console" || (!!process.env.RESEND_API_KEY && !!process.env.MAIL_FROM);

export async function sendMail(mail: Mail) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM;
  if (process.env.MAIL_TRANSPORT === "console" || !key || !from) {
    if (process.env.MAIL_TRANSPORT !== "console" && process.env.NODE_ENV === "production") return; // e-mail desligado
    console.info(`\n[e-mail de desenvolvimento] Para: ${mail.to}\nAssunto: ${mail.subject}\n${mail.text}\n`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: mail.to, subject: mail.subject, html: mail.html, text: mail.text }),
  });
  if (!res.ok) throw new Error(`Falha ao enviar e-mail (${res.status})`);
}

export function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
