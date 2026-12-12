import http from "node:http";
import { expect, test } from "@playwright/test";
import { loginAdmin } from "./helpers";

// Google SIMULADO: o servidor do sistema precisa subir com
// GOOGLE_CLIENT_ID=id-teste GOOGLE_CLIENT_SECRET=segredo-teste
// GOOGLE_OAUTH_BASE=http://127.0.0.1:4011/auth GOOGLE_TOKEN_URL=http://127.0.0.1:4011/token
// GOOGLE_CALENDAR_API=http://127.0.0.1:4011/calendar/v3 e o teste rodar com E2E_GOOGLE=1.
test.skip(process.env.E2E_GOOGLE !== "1", "rode com E2E_GOOGLE=1 e o Google simulado");
test.describe.configure({ timeout: 120_000 });
test.use({ actionTimeout: 10_000 });

const run = Date.now();
const pad = (n: number) => String(n).padStart(2, "0");
const inDays = (d: number) => {
  const t = new Date(Date.now() - 3 * 3600_000 + d * 86400_000);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
};

test("Google Agenda: conecta, traz eventos do Google e envia os do sistema", async ({ page }) => {
  const DAY = inDays(3);
  const gEvents = new Map<string, Record<string, unknown>>([
    [`g${run}`, { id: `g${run}`, status: "confirmed", updated: "2026-01-01T00:00:00Z", summary: `Reunião vinda do Google ${run}`, start: { dateTime: `${DAY}T15:00:00-03:00` }, end: { dateTime: `${DAY}T16:00:00-03:00` } }],
  ]);
  const calls: string[] = [];
  let n = 0;
  const server = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      const url = new URL(req.url!, "http://x");
      calls.push(`${req.method} ${url.pathname}`);
      res.setHeader("content-type", "application/json");
      if (url.pathname === "/auth") {
        res.statusCode = 302;
        res.setHeader("location", `${url.searchParams.get("redirect_uri")}?code=codigo-teste&state=${url.searchParams.get("state")}`);
        return res.end();
      }
      if (url.pathname === "/token") {
        const idPayload = Buffer.from(JSON.stringify({ email: "produtora@exemplo.local" })).toString("base64url");
        return res.end(JSON.stringify({ access_token: "acesso", refresh_token: "permanente", scope: "openid email https://www.googleapis.com/auth/calendar.events", id_token: `x.${idPayload}.y` }));
      }
      const m = url.pathname.match(/^\/calendar\/v3\/calendars\/primary\/events(?:\/(.+))?$/);
      if (m) {
        if (req.headers.authorization !== "Bearer acesso") { res.statusCode = 401; return res.end("{}"); }
        if (!m[1] && req.method === "GET") return res.end(JSON.stringify({ items: [...gEvents.values()] }));
        if (!m[1] && req.method === "POST") {
          const ev = { ...JSON.parse(raw), id: `novo${++n}`, updated: `2026-02-0${n}T00:00:00Z`, status: "confirmed" };
          gEvents.set(ev.id, ev);
          return res.end(JSON.stringify(ev));
        }
        if (m[1] && req.method === "PATCH") {
          const ev = { ...gEvents.get(m[1]), ...JSON.parse(raw), updated: `2026-03-0${++n}T00:00:00Z` };
          gEvents.set(m[1], ev);
          return res.end(JSON.stringify(ev));
        }
        if (m[1] && req.method === "DELETE") { gEvents.delete(m[1]); res.statusCode = 204; return res.end(); }
      }
      res.statusCode = 404;
      res.end("{}");
    });
  });
  await new Promise<void>((r) => server.listen(4011, "127.0.0.1", r));
  try {
    await loginAdmin(page);
    await page.goto("/agenda");
    const card = page.getByTestId("google-agenda");
    // limpa conexão de execução anterior
    if (await card.getByRole("button", { name: "Desconectar" }).isVisible()) {
      page.once("dialog", (d) => d.accept());
      await card.getByRole("button", { name: "Desconectar" }).click();
      await expect(card.getByRole("link", { name: "Conectar Google Agenda" })).toBeVisible();
    }
    await card.getByRole("link", { name: "Conectar Google Agenda" }).click();
    await expect(page.getByText("Google Agenda conectado.")).toBeVisible();
    await expect(card.getByText("produtora@exemplo.local")).toBeVisible();

    // evento do Google aparece na Agenda
    await page.goto(`/agenda?mes=${DAY.slice(0, 7)}&dia=${DAY}`);
    await expect(page.getByText(`Reunião vinda do Google ${run}`).first()).toBeVisible();

    // compromisso criado no sistema vai para o Google
    await page.goto(`/agenda/novo?data=${DAY}`);
    await page.getByLabel("Título").fill(`Gravação do sistema ${run}`);
    await page.getByLabel("Início").fill("09:00");
    await page.getByRole("button", { name: /Salvar/ }).click();
    await expect(page).toHaveURL(/\/agenda\?mes=/);
    const sent = [...gEvents.values()].find((e) => e.summary === `Gravação do sistema ${run}`);
    expect(sent).toBeTruthy();
    expect(sent!.start).toEqual({ dateTime: `${DAY}T12:00:00.000Z`, timeZone: "America/Sao_Paulo" });

    // mudou no Google → "Sincronizar agora" traz a mudança
    gEvents.set(`g${run}`, { ...gEvents.get(`g${run}`)!, summary: `Reunião remarcada ${run}`, updated: "2026-05-01T00:00:00Z" });
    await card.getByRole("button", { name: "Sincronizar agora" }).click();
    await expect(card.getByText(/Sincronizado: .*1 atualizado/)).toBeVisible();
    await page.reload();
    await expect(page.getByText(`Reunião remarcada ${run}`).first()).toBeVisible();

    // apagado no Google → sai do sistema
    gEvents.delete(`g${run}`);
    await card.getByRole("button", { name: "Sincronizar agora" }).click();
    await expect(card.getByText(/1 removido/)).toBeVisible();
    await page.reload();
    await expect(page.getByText(`Reunião remarcada ${run}`)).toHaveCount(0);

    // excluir no sistema → apaga no Google
    await page.locator('a[href^="/agenda/c"]', { hasText: `Gravação do sistema ${run}` }).click();
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: /Excluir/ }).click();
    await expect(page).toHaveURL(/\/agenda$/);
    expect([...gEvents.values()].some((e) => e.summary === `Gravação do sistema ${run}`)).toBe(false);
  } finally {
    server.close();
  }
});
