import { createRequire } from "node:module";
import { SMTPServer } from "smtp-server";
import { expect, test } from "@playwright/test";
import { loginAdmin } from "./helpers";

// Servidor de e-mail SIMULADO (IMAP na 4012, SMTP na 4013). Somente dados fictícios.
// O sistema precisa subir com EMAIL_USUARIO=rec@exemplo.local EMAIL_SENHA=senha-de-teste
// EMAIL_IMAP_HOST=127.0.0.1 EMAIL_IMAP_PORTA=4012 EMAIL_SMTP_HOST=127.0.0.1 EMAIL_SMTP_PORTA=4013 EMAIL_SEGURO=nao
// e o teste rodar com E2E_EMAIL=1.
test.skip(process.env.E2E_EMAIL !== "1", "rode com E2E_EMAIL=1 e o servidor de e-mail simulado");
test.describe.configure({ timeout: 120_000 });
test.use({ actionTimeout: 10_000 });

const require = createRequire(__filename);
const hoodiecrow = require("hoodiecrow-imap");

const run = Date.now();
const CLIENTE = `Cliente Caixa ${run} Ltda`;
const EMAIL = `caixa${run}@exemplo.local`;

function raw(from: string, subject: string, body: string, id: string) {
  return `From: Cliente Teste <${from}>\r\nTo: rec@exemplo.local\r\nSubject: ${subject}\r\nDate: Wed, 10 Dec 2026 10:00:00 -0300\r\nMessage-ID: <${id}@exemplo.local>\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n${body}\r\n`;
}

test("e-mail com a conta da REC: caixa de entrada, abrir, responder e enviar", async ({ page }) => {
  const imap = hoodiecrow({
    plugins: ["ID", "UNSELECT", "SPECIAL-USE", "ENABLE"],
    storage: {
      INBOX: { messages: [{ raw: raw(EMAIL, `Pedido de orcamento ${run}`, "Ola! Queremos um video institucional.", `m${run}`), flags: [] }] },
      "": { separator: "/", folders: { Sent: { "special-use": "\\Sent", messages: [] } } },
    },
    users: { "rec@exemplo.local": { password: "senha-de-teste" } },
  });
  const sent: { to: string[]; data: string; user?: string }[] = [];
  const smtp = new SMTPServer({
    secure: false,
    disabledCommands: ["STARTTLS"],
    allowInsecureAuth: true,
    onAuth(auth, _s, cb) {
      if (auth.username === "rec@exemplo.local" && auth.password === "senha-de-teste") cb(null, { user: auth.username });
      else cb(new Error("Senha errada"));
    },
    onData(stream, session, cb) {
      let data = "";
      stream.on("data", (c: Buffer) => (data += c.toString()));
      stream.on("end", () => {
        sent.push({ to: session.envelope.rcptTo.map((r) => r.address), data, user: session.user as string });
        cb();
      });
    },
  });
  await new Promise<void>((r) => imap.listen(4012, r));
  await new Promise<void>((r) => smtp.listen(4013, "127.0.0.1", r));
  try {
    await loginAdmin(page);

    await page.goto("/clientes/novo");
    await page.getByLabel("Razão social").fill(CLIENTE);
    await page.getByLabel("E-mail", { exact: true }).fill(EMAIL);
    await page.getByRole("button", { name: "Salvar cliente" }).click();
    await expect(page.getByText("Cliente cadastrado.")).toBeVisible();
    const clientUrl = page.url();

    // caixa de entrada mostra a mensagem e reconhece o cliente
    await page.goto("/email");
    const inbox = page.getByTestId("caixa-de-entrada");
    await expect(inbox.getByText(`Pedido de orcamento ${run}`)).toBeVisible();
    await expect(inbox.getByText(CLIENTE)).toBeVisible();

    // abrir e responder
    await inbox.getByText(`Pedido de orcamento ${run}`).click();
    await expect(page.getByTestId("corpo-email")).toContainText("Queremos um video institucional.");
    await expect(page.getByLabel("Assunto")).toHaveValue(`Re: Pedido de orcamento ${run}`);
    await page.getByLabel("Mensagem").fill("Obrigado! Envio a proposta hoje.");
    await page.getByRole("button", { name: "Enviar e-mail" }).click();
    await expect(page.getByText("E-mail enviado e registrado no histórico do cliente.")).toBeVisible();
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toEqual([EMAIL]);
    expect(sent[0].user).toBe("rec@exemplo.local");
    expect(sent[0].data).toContain(`In-Reply-To: <m${run}@exemplo.local>`);
    expect(sent[0].data).toContain("Obrigado! Envio a proposta hoje.");

    // nova mensagem para e-mail digitado (sem cliente): só envia
    await page.goto("/email");
    await page.getByLabel("E-mail", { exact: true }).fill(`outro${run}@exemplo.local`);
    await page.getByLabel("Assunto").fill(`Ola ${run}`);
    await page.getByLabel("Mensagem").fill("Teste.");
    await page.getByRole("button", { name: "Enviar e-mail" }).click();
    await expect(page.getByText("E-mail enviado.", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Mensagem")).toHaveValue("");
    expect(sent).toHaveLength(2);

    // histórico do cliente
    await page.goto(clientUrl);
    await expect(page.getByText(`E-mail para ${EMAIL}: Re: Pedido de orcamento ${run}`)).toBeVisible();
  } finally {
    await new Promise((r) => smtp.close(() => r(null)));
    imap.close();
  }
});
