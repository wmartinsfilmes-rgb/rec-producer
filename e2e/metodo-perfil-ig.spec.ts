import "dotenv/config";
import { expect, test } from "@playwright/test";
import pg from "pg";
import { loginAdmin } from "./helpers";

test.describe.configure({ timeout: 90_000 });

const dbUrl = process.env.DATABASE_URL?.replace(/\?.*$/, "");
async function sql(q: string, params: unknown[] = []) {
  const c = new pg.Client({ connectionString: dbUrl });
  await c.connect();
  try { return await c.query(q, params); } finally { await c.end(); }
}

test("método REC: novo perfil escolhe o perfil do Instagram e traz cliente e @", async ({ page }) => {
  await sql(`DELETE FROM perfis_conteudo WHERE "clientId" IN ('e2e_mp_cli', 'e2e_mp_sem')`);
  await sql(`DELETE FROM instagram_accounts WHERE id IN ('e2e_mp_conta', 'e2e_mp_prod')`);
  await sql(`DELETE FROM clients WHERE id IN ('e2e_mp_cli', 'e2e_mp_sem')`);
  await sql(`INSERT INTO clients (id, name, "tradeName", active, "createdAt", "updatedAt") VALUES ('e2e_mp_cli', 'Doceria Perfil Ltda', 'Doceria Perfil', true, now(), now()), ('e2e_mp_sem', 'Cliente Sem Instagram MP', NULL, true, now(), now())`);
  await sql(`INSERT INTO instagram_accounts (id, "igUserId", "clientId", username, fonte, "tokenEnc", "tokenExpiresAt", "updatedAt") VALUES ('e2e_mp_conta', 'ig_mp_1', 'e2e_mp_cli', 'doceria.perfil', 'zernio', 'x', now() + interval '1 year', now())`);

  await loginAdmin(page);
  await page.goto("/marketing/metodo-rec/perfis/novo");
  const campo = page.getByLabel("Perfil do Instagram");
  await expect(campo.getByRole("option", { name: "@doceria.perfil · Doceria Perfil" })).toHaveCount(1);
  await expect(campo.getByRole("option", { name: /Cliente Sem Instagram MP/ })).toHaveCount(0);
  await campo.selectOption({ label: "@doceria.perfil · Doceria Perfil" });
  await expect(page.getByLabel("@ do Instagram")).toHaveValue("@doceria.perfil");
  await page.getByLabel("Nicho / segmento").fill("Doceria artesanal");
  await page.getByLabel("Público-alvo").fill("Famílias do bairro");
  await page.getByRole("button", { name: "Criar perfil" }).click();
  await expect(page.getByText("Perfil salvo.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Doceria Perfil" })).toBeVisible();
  await expect(page.getByLabel("Perfil do Instagram")).toHaveValue("e2e_mp_cli");
  await expect(page.getByLabel("@ do Instagram")).toHaveValue("@doceria.perfil");

  // o perfil já usado não aparece de novo em "Novo perfil"
  await page.goto("/marketing/metodo-rec/perfis/novo");
  await expect(page.getByRole("option", { name: /@doceria\.perfil/ })).toHaveCount(0);

  await sql(`DELETE FROM perfis_conteudo WHERE "clientId" = 'e2e_mp_cli'`);
  await sql(`DELETE FROM instagram_accounts WHERE id = 'e2e_mp_conta'`);
  await sql(`DELETE FROM clients WHERE id IN ('e2e_mp_cli', 'e2e_mp_sem')`);
});

test("método REC: novo roteiro lista os perfis do Instagram, inclusive o da produtora", async ({ page }) => {
  await sql(`DELETE FROM perfis_conteudo WHERE "clientId" = 'e2e_mr_cli'`);
  await sql(`DELETE FROM instagram_accounts WHERE id IN ('e2e_mr_conta', 'e2e_mr_prod')`);
  await sql(`DELETE FROM clients WHERE id = 'e2e_mr_cli'`);
  await sql(`INSERT INTO clients (id, name, "tradeName", active, "createdAt", "updatedAt") VALUES ('e2e_mr_cli', 'Ótica Roteiro Ltda', 'Ótica Roteiro', true, now(), now())`);
  await sql(`INSERT INTO instagram_accounts (id, "igUserId", "clientId", username, fonte, "tokenEnc", "tokenExpiresAt", "updatedAt") VALUES
    ('e2e_mr_conta', 'ig_mr_1', 'e2e_mr_cli', 'otica.roteiro', 'zernio', 'x', now() + interval '1 year', now()),
    ('e2e_mr_prod', 'ig_mr_2', NULL, 'produtora.roteiro', 'zernio', 'x', now() + interval '1 year', now())`);

  await loginAdmin(page);
  await page.goto("/marketing/metodo-rec/roteiros/novo");
  const campo = page.getByLabel(/Para qual perfil é este roteiro/);
  await expect(campo.getByRole("option", { name: "@otica.roteiro · Ótica Roteiro" })).toHaveCount(1);
  await expect(campo.getByRole("option", { name: "@produtora.roteiro · REC Producer (produtora)" })).toHaveCount(1);
  await campo.selectOption({ label: "@otica.roteiro · Ótica Roteiro" });
  await expect(page.getByText("Este perfil ainda não tem nicho, público e tom no Método REC")).toBeVisible();
  await campo.selectOption({ label: "@produtora.roteiro · REC Producer (produtora)" });
  await expect(page.getByText("Este perfil ainda não tem nicho, público e tom no Método REC")).toHaveCount(0);

  // cliente excluído em Clientes: o perfil continua em Perfis do Instagram, então continua aqui
  await sql(`UPDATE clients SET "deletedAt" = now() WHERE id = 'e2e_mr_cli'`);
  await page.reload();
  await expect(page.getByLabel(/Para qual perfil é este roteiro/).getByRole("option", { name: "@otica.roteiro · Ótica Roteiro" })).toHaveCount(1);
  await sql(`UPDATE clients SET "deletedAt" = NULL WHERE id = 'e2e_mr_cli'`);

  // com perfil de conteúdo, o botão "Novo roteiro" do perfil já deixa o @ escolhido
  await sql(`INSERT INTO perfis_conteudo (id, "clientId", instagram, niche, audience, "createdAt", "updatedAt") VALUES ('e2e_mr_perfil', 'e2e_mr_cli', '@otica.roteiro', 'Ótica', 'Quem usa óculos', now(), now())`);
  await page.goto("/marketing/metodo-rec/roteiros/novo?perfil=e2e_mr_perfil");
  await expect(page.getByLabel(/Para qual perfil é este roteiro/)).toHaveValue("ig:e2e_mr_conta");

  await sql(`DELETE FROM perfis_conteudo WHERE "clientId" = 'e2e_mr_cli'`);
  await sql(`DELETE FROM instagram_accounts WHERE id IN ('e2e_mr_conta', 'e2e_mr_prod')`);
  await sql(`DELETE FROM clients WHERE id = 'e2e_mr_cli'`);
});
