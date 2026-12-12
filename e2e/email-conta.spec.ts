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

const PIXEL = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
function rawHtml(subject: string, id: string) {
  const b = `b${id}`;
  return [
    `From: Banco Teste <banco@exemplo.local>`, `To: rec@exemplo.local`, `Subject: ${subject}`, `Date: Wed, 10 Dec 2026 11:00:00 -0300`,
    `Message-ID: <${id}@exemplo.local>`, `MIME-Version: 1.0`, `Content-Type: multipart/mixed; boundary="${b}"`, ``,
    `--${b}`, `Content-Type: multipart/related; boundary="r${b}"`, ``,
    `--r${b}`, `Content-Type: text/html; charset=utf-8`, ``,
    `<html><body><h1 id="titulo">Oferta especial</h1><img alt="logo" src="cid:logo@x"><img alt="banner" src="https://imagens.exemplo.local/banner.png"><script>parent.document.title="hack"</script><a href="https://exemplo.local">Saiba mais</a></body></html>`,
    `--r${b}`, `Content-Type: image/png`, `Content-ID: <logo@x>`, `Content-Disposition: inline; filename="logo.png"`, `Content-Transfer-Encoding: base64`, ``, PIXEL,
    `--r${b}--`,
    `--${b}`, `Content-Type: application/pdf; name="extrato.pdf"`, `Content-Disposition: attachment; filename="extrato.pdf"`, `Content-Transfer-Encoding: base64`, ``,
    Buffer.from("%PDF-1.4 extrato de teste").toString("base64"),
    `--${b}--`, ``,
  ].join("\r\n");
}

test("e-mail com a conta da REC: caixa de entrada, abrir, responder e enviar", async ({ page }) => {
  const imap = hoodiecrow({
    plugins: ["ID", "UNSELECT", "SPECIAL-USE", "ENABLE", "MOVE", "UIDPLUS"],
    storage: {
      INBOX: {
        messages: [
          { raw: raw(EMAIL, `Pedido de orcamento ${run}`, "Ola! Queremos um video institucional.", `m${run}`), flags: [] },
          { raw: rawHtml(`Oferta ${run}`, `h${run}`), flags: [] },
        ],
      },
      "": {
        separator: "/",
        folders: {
          Sent: { "special-use": "\\Sent", messages: [] },
          Drafts: { "special-use": "\\Drafts", messages: [] },
          Spam: { "special-use": "\\Junk", messages: [] },
          Trash: { "special-use": "\\Trash", messages: [] },
        },
      },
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
    await page.getByRole("button", { name: "Atualizar caixa de entrada" }).click();
    await expect(inbox.getByText(`Pedido de orcamento ${run}`)).toBeVisible();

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

    // e-mail em HTML: visual original isolado, imagem embutida aparece, imagens de fora só com clique, anexo para baixar
    await page.goto("/email");
    await inbox.getByText(`Oferta ${run}`).click();
    const frame = page.frameLocator('[data-testid="corpo-email-html"]');
    await expect(frame.locator("#titulo")).toHaveText("Oferta especial");
    await expect(frame.locator('img[alt="logo"]')).toHaveAttribute("src", /^data:image\/png;base64,/);
    await expect(frame.locator("script")).toHaveCount(0);
    await expect(page.getByText("As imagens deste e-mail estão ocultas.")).toBeVisible();
    await page.getByRole("button", { name: "Mostrar imagens" }).click();
    await expect(page.getByText("As imagens deste e-mail estão ocultas.")).toHaveCount(0);
    await expect(frame.locator("#titulo")).toHaveText("Oferta especial");
    const download = page.waitForEvent("download");
    await page.getByRole("link", { name: "extrato.pdf" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("extrato.pdf");
    const { readFile } = await import("node:fs/promises");
    expect((await readFile((await file.path())!)).toString()).toBe("%PDF-1.4 extrato de teste");
    await expect(page.getByRole("link", { name: "logo.png" })).toHaveCount(0);

    // nova mensagem para e-mail digitado (sem cliente): só envia
    await page.goto("/email");
    await page.getByRole("link", { name: "Escrever e-mail" }).click();
    await expect(page).toHaveURL("/email/novo");
    await page.getByLabel("E-mail", { exact: true }).fill(`outro${run}@exemplo.local`);
    await page.getByLabel("Assunto").fill(`Ola ${run}`);
    await page.getByLabel("Mensagem").fill("Teste.");
    await page.getByLabel("Anexar arquivos").setInputFiles([
      { name: "proposta.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 proposta") },
      { name: "orçamento.txt", mimeType: "text/plain", buffer: Buffer.from("valor") },
    ]);
    await expect(page.getByTestId("anexos-escolhidos")).toContainText("proposta.pdf");
    await page.getByRole("button", { name: "Tirar orçamento.txt" }).click();
    await expect(page.getByTestId("anexos-escolhidos")).not.toContainText("orçamento.txt");
    await page.getByRole("button", { name: "Enviar e-mail" }).click();
    await expect(page.getByText("E-mail enviado.", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Mensagem")).toHaveValue("");
    await expect(page.getByTestId("anexos-escolhidos")).toHaveCount(0);
    expect(sent).toHaveLength(2);
    expect(sent[1].data).toContain('filename=proposta.pdf');
    expect(sent[1].data).toContain(Buffer.from("%PDF-1.4 proposta").toString("base64"));
    expect(sent[1].data).not.toContain("orçamento");

    // histórico do cliente
    await page.goto(clientUrl);
    await expect(page.getByText(`E-mail para ${EMAIL}: Re: Pedido de orcamento ${run}`)).toBeVisible();

    // pastas como no Gmail: Enviados tem a cópia do que saiu
    await page.goto("/email");
    await page.getByRole("link", { name: "Enviados" }).click();
    await expect(page).toHaveURL("/email?pasta=enviados");
    await expect(inbox.getByText(`Re: Pedido de orcamento ${run}`)).toBeVisible();
    await expect(inbox.getByText(`Para: ${EMAIL}`)).toBeVisible();

    // marcar como spam e desfazer
    await page.getByRole("link", { name: "Entrada" }).click();
    await inbox.getByText(`Oferta ${run}`).click();
    await page.getByRole("button", { name: "Marcar como spam" }).click();
    await expect(page.getByText("E-mail movido para o Spam.")).toBeVisible();
    await expect(inbox.getByText(`Oferta ${run}`)).toHaveCount(0);
    await page.getByRole("link", { name: "Spam" }).click();
    await inbox.getByText(`Oferta ${run}`).click();
    await expect(page.getByRole("link", { name: "extrato.pdf" })).toBeVisible();
    await page.getByRole("button", { name: "Não é spam" }).click();
    await expect(page.getByText("E-mail movido para a Entrada.")).toBeVisible();
    await expect(page.getByText("Nada no Spam.")).toBeVisible();

    // excluir vai para a Lixeira (com confirmação) e dá para restaurar
    await page.getByRole("link", { name: "Entrada" }).click();
    await inbox.getByText(`Oferta ${run}`).click();
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Excluir", exact: true }).click();
    await expect(page.getByText("E-mail movido para a Lixeira.", { exact: false })).toBeVisible();
    await expect(inbox.getByText(`Oferta ${run}`)).toHaveCount(0);
    await page.getByRole("link", { name: "Lixeira" }).click();
    await inbox.getByText(`Oferta ${run}`).click();
    await page.getByRole("button", { name: "Restaurar para a Entrada" }).click();
    await expect(page.getByText("E-mail movido para a Entrada.")).toBeVisible();
    await page.getByRole("link", { name: "Entrada" }).click();
    await expect(inbox.getByText(`Oferta ${run}`)).toBeVisible();

    // cancelar a confirmação não move nada
    await inbox.getByText(`Oferta ${run}`).click();
    page.once("dialog", (d) => d.dismiss());
    await page.getByRole("button", { name: "Excluir", exact: true }).click();
    await expect(page.getByTestId("acoes-email")).toBeVisible();
    await expect(page).toHaveURL(/\/email\/m\//);

    // excluir para sempre só existe dentro da Lixeira
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Excluir", exact: true }).click();
    await expect(page.getByText("E-mail movido para a Lixeira.", { exact: false })).toBeVisible();
    await page.getByRole("link", { name: "Lixeira" }).click();
    await inbox.getByText(`Oferta ${run}`).click();
    let confirmText = "";
    page.once("dialog", (d) => { confirmText = d.message(); d.accept(); });
    await page.getByRole("button", { name: "Excluir para sempre" }).click();
    await expect(page.getByText("E-mail excluído para sempre.")).toBeVisible();
    expect(confirmText).toContain("PARA SEMPRE");
    await expect(page.getByText("A Lixeira está vazia.")).toBeVisible();

    // marcar como não lida
    await page.getByRole("link", { name: "Entrada" }).click();
    await inbox.getByText(`Pedido de orcamento ${run}`).click();
    await page.getByRole("button", { name: "Marcar como não lida" }).click();
    await expect(page).toHaveURL("/email?pasta=entrada");
    await expect(inbox.locator("p.font-semibold", { hasText: "Cliente Teste" })).toBeVisible();
  } finally {
    await new Promise((r) => smtp.close(() => r(null)));
    imap.close();
  }
});
