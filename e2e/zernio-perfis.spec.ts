import "dotenv/config";
import http from "node:http";
import { expect, test } from "@playwright/test";
import pg from "pg";
import { loginAdmin } from "./helpers";

// Zernio SIMULADO: o servidor do sistema precisa subir com ZERNIO_API_URL=http://127.0.0.1:4011/api/v1
// e o teste rodar com E2E_ZERNIO=1.
test.skip(process.env.E2E_ZERNIO !== "1", "rode com E2E_ZERNIO=1 e o Zernio simulado");
test.describe.configure({ timeout: 120_000 });
test.use({ actionTimeout: 10_000 });

const dbUrl = process.env.DATABASE_URL?.replace(/\?.*$/, "");
async function sql(q: string, params: unknown[] = []) {
  const c = new pg.Client({ connectionString: dbUrl });
  await c.connect();
  try { return await c.query(q, params); } finally { await c.end(); }
}

const CHAVE_BOA = "sk_teste_loja_0123456789";
const CHAVE_NOVA = "sk_teste_loja_nova_98765";

test("perfis do Instagram: cadastra o cliente com a chave do Zernio, puxa os dados e troca a chave", async ({ page }) => {
  const auth: string[] = [];
  const posts: { method: string; path: string; body: Record<string, unknown> }[] = [];
  const server = http.createServer(async (req, res) => {
    auth.push(String(req.headers.authorization));
    let raw = "";
    for await (const c of req) raw += c;
    const key = String(req.headers.authorization).replace("Bearer ", "");
    const send = (status: number, body: unknown) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
    if (key !== CHAVE_BOA && key !== CHAVE_NOVA) return send(401, { error: "invalid_credentials" });
    const url = new URL(req.url!, "http://x");
    if (url.pathname === "/api/v1/accounts") {
      return send(200, { hasAnalyticsAccess: true, accounts: [{ _id: "acc_loja", platform: "instagram", username: "loja.zernio", displayName: "Loja Zernio", platformUserId: "ig_777001", isActive: true, followersCount: 4321 }] });
    }
    if (url.pathname === "/api/v1/accounts/acc_loja/posts") {
      const ontem = new Date(Date.now() - 86400_000).toISOString();
      return send(200, { status: "success", posts: [{ id: "zp_1", message: "Bastidores da gravação", createdTime: ontem, permalink: "https://www.instagram.com/p/zp1/", picture: "https://example.com/zp1.jpg", mediaType: "IMAGE", likeCount: 87, commentCount: 9 }] });
    }
    if (url.pathname.startsWith("/api/v1/posts")) {
      posts.push({ method: req.method!, path: url.pathname, body: raw ? JSON.parse(raw) : {} });
      if (req.method === "POST") {
        const agendado = new Date(String(JSON.parse(raw).scheduledFor)).getTime() > Date.now() + 60_000;
        return send(201, { post: { _id: `zpost_${posts.length}`, status: agendado ? "scheduled" : "publishing", platforms: [{ platform: "instagram", status: "pending" }] } });
      }
      if (req.method === "DELETE") return send(200, { message: "ok" });
      return send(200, { post: { _id: url.pathname.split("/").pop(), status: "published", platforms: [{ platform: "instagram", status: "published", platformPostUrl: "https://www.instagram.com/p/publicado1/" }] } });
    }
    if (url.pathname === "/api/v1/analytics/instagram/follower-history") {
      return send(200, { success: true, metrics: { followers_gained: { total: 5, values: [{ date: url.searchParams.get("toDate"), value: 5 }] } } });
    }
    send(404, { error: "not_found" });
  });
  await new Promise<void>((r) => server.listen(4011, "127.0.0.1", r));
  try {
    await sql(`DELETE FROM instagram_accounts`);
    await sql(`DELETE FROM clients WHERE id = 'e2e_cli_zernio'`);
    await sql(`INSERT INTO clients (id, name, "tradeName", active, "createdAt", "updatedAt") VALUES ('e2e_cli_zernio', 'Loja Zernio Ltda', 'Loja Zernio', true, now(), now())`);

    await loginAdmin(page);
    await page.goto("/marketing/instagram");
    await page.getByTestId("gerenciar-perfis").click();
    await expect(page.getByRole("heading", { name: "Perfis do Instagram" })).toBeVisible();

    // chave errada: o Zernio recusa e nada é salvo
    // o nome é digitado; bate com o cliente do CRM mesmo em minúsculas
    await page.getByLabel("Cliente").fill("loja zernio");
    await page.getByLabel("Chave de API do Zernio").fill("chave-errada-123456");
    await page.getByRole("button", { name: "Cadastrar perfil" }).click();
    await expect(page.getByText(/chave do Zernio é inválida/)).toBeVisible();
    expect((await sql(`SELECT count(*)::int AS n FROM instagram_accounts`)).rows[0].n).toBe(0);
    expect((await sql(`SELECT count(*)::int AS n FROM clients WHERE name ILIKE 'loja zernio%'`)).rows[0].n).toBe(1);

    // chave certa: cadastra, puxa perfil e publicações
    await page.getByLabel("Chave de API do Zernio").fill(CHAVE_BOA);
    await page.getByRole("button", { name: "Cadastrar perfil" }).click();
    await expect(page.getByText("Perfil @loja.zernio cadastrado.")).toBeVisible();
    const tabela = page.getByTestId("perfis-zernio");
    await expect(tabela).toContainText("Loja Zernio");
    await expect(tabela).toContainText("@loja.zernio");
    await expect(tabela).toContainText("4.321");
    await expect(tabela).toContainText("Funcionando");

    // a chave fica cifrada no banco, nunca em texto
    const row = (await sql(`SELECT "tokenEnc", fonte, "clientId" FROM instagram_accounts`)).rows[0];
    expect(row.fonte).toBe("zernio");
    expect(row.clientId).toBe("e2e_cli_zernio");
    expect(row.tokenEnc).not.toContain(CHAVE_BOA);

    // o perfil aparece na aba Instagram com a publicação puxada
    await tabela.getByRole("link", { name: "@loja.zernio" }).click();
    await expect(page.getByTestId("perfil-instagram")).toContainText("4.321 seguidores");
    await expect(page.locator(`a[title*="Bastidores da gravação"]`)).toBeVisible();

    // trocar a chave
    await page.goto("/marketing/instagram/perfis");
    await page.getByRole("button", { name: "Trocar chave" }).click();
    await page.getByLabel("Nova chave do Zernio de @loja.zernio").fill(CHAVE_NOVA);
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByText("Chave trocada.")).toBeVisible();
    expect(auth.at(-1)).toBe(`Bearer ${CHAVE_NOVA}`);

    // o cliente já com perfil some das sugestões e não pode ganhar outro perfil
    await expect(page.locator('#zp-clientes option[value="Loja Zernio"]')).toHaveCount(0);
    await page.getByLabel("Cliente").fill("Loja Zernio");
    await page.getByLabel("Chave de API do Zernio").fill(CHAVE_BOA);
    await page.getByRole("button", { name: "Cadastrar perfil" }).click();
    await expect(page.getByText(/Esse cliente já tem o perfil @loja.zernio/)).toBeVisible();

    // ---- publicar e agendar o post do cliente pelo Zernio ----
    page.on("dialog", (d) => d.accept());
    const em2dias = new Date(Date.now() + 2 * 86400_000);
    await sql(`DELETE FROM social_posts WHERE id LIKE 'e2e_zp%'`);
    await sql(`INSERT INTO social_posts (id, title, format, status, "scheduledAt", caption, "clientId", "createdAt", "updatedAt") VALUES
               ('e2e_zp1', 'Post com foto', 'FOTO', 'PRODUCAO', $1, 'Legenda do post', 'e2e_cli_zernio', now(), now()),
               ('e2e_zp2', 'Post sem mídia', 'FOTO', 'PRODUCAO', $1, 'Legenda', 'e2e_cli_zernio', now(), now())`, [em2dias.toISOString()]);
    await sql(`INSERT INTO post_media (id, "postId", kind, "fileName", "mimeType", size, "storageKey", position, "createdAt") VALUES
               ('e2e_zpm1', 'e2e_zp1', 'IMAGEM', 'foto.jpg', 'image/jpeg', 10, 'e2ezpm1.jpg', 0, now())`);

    // sem foto: o sistema avisa antes de mandar
    await page.goto("/marketing/instagram/e2e_zp2");
    await page.getByRole("button", { name: "Publicar agora" }).click();
    await expect(page.getByText(/exige pelo menos uma foto ou vídeo/)).toBeVisible();
    expect(posts.length).toBe(0);

    // agendar para a data do post
    await page.goto("/marketing/instagram/e2e_zp1");
    const card = page.getByTestId("publicar-instagram");
    await expect(card).toContainText("Vai para @loja.zernio");
    await expect(card).toContainText("Ainda não foi enviado");
    await card.getByRole("button", { name: "Agendar no Instagram" }).click();
    await expect(page.getByText("Agendado no Instagram. Ele sai sozinho na data do post.")).toBeVisible();
    const enviado = posts.at(-1)!;
    expect(enviado.method).toBe("POST");
    expect(enviado.body.content).toBe("Legenda do post");
    expect(new Date(String(enviado.body.scheduledFor)).getTime()).toBe(em2dias.getTime());
    expect((enviado.body.platforms as { accountId: string }[])[0].accountId).toBe("acc_loja");
    expect((enviado.body.mediaItems as { type: string }[])[0].type).toBe("image");
    await page.reload();
    await expect(card).toContainText("Agendado no Instagram");
    expect((await sql(`SELECT status FROM social_posts WHERE id = 'e2e_zp1'`)).rows[0].status).toBe("AGENDADO");

    // cancelar o agendamento
    await card.getByRole("button", { name: "Cancelar agendamento" }).click();
    await expect(page.getByText("Agendamento cancelado. O post voltou para Em produção.")).toBeVisible();
    expect(posts.at(-1)!.method).toBe("DELETE");

    // publicar agora: sai em instantes e vira Publicado com o link
    await page.reload();
    await card.getByRole("button", { name: "Publicar agora" }).click();
    await expect(page.getByText(/Enviado\. O Instagram leva alguns instantes/)).toBeVisible();
    await page.reload();
    await expect(card).toContainText("Publicado no Instagram");
    await expect(card.getByRole("link", { name: "Ver no Instagram" })).toHaveAttribute("href", "https://www.instagram.com/p/publicado1/");
    const fim = (await sql(`SELECT status, link FROM social_posts WHERE id = 'e2e_zp1'`)).rows[0];
    expect(fim.status).toBe("PUBLICADO");
    expect(fim.link).toBe("https://www.instagram.com/p/publicado1/");
  } finally {
    server.close();
    await sql(`DELETE FROM social_posts WHERE id LIKE 'e2e_zp%'`);
    await sql(`DELETE FROM instagram_accounts`);
    await sql(`DELETE FROM clients WHERE id = 'e2e_cli_zernio'`);
  }
});
