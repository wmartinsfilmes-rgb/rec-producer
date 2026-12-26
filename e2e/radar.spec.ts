import { expect, test } from "@playwright/test";
import { loginAdmin } from "./helpers";

// Somente perfis e links fictícios.
test.describe.configure({ timeout: 90_000 });
test.use({ actionTimeout: 10_000 });

const run = Date.now();
const PERFIL = `perfil_exemplo_${run}`;
const CODE = `Ex${run}`;
const MODELO = `modelo_${String(run).slice(-8)}`;
const TEMA = `temaexemplo${run}`;

test("radar REC: tema no radar, referência salva e virar ideia de post", async ({ page }) => {
  await loginAdmin(page);
  await page.locator('[data-nav-group="destaque"]').getByRole("link", { name: "Método REC" }).click();
  await page.getByRole("navigation", { name: "Método REC" }).getByRole("link", { name: "Radar REC" }).click();
  await expect(page).toHaveURL(/\/marketing\/metodo-rec\/radar$/);

  await page.getByLabel("Tema (hashtag)").fill("video-maker");
  await page.getByRole("button", { name: "Adicionar tema" }).click();
  await expect(page.getByText("não serve como hashtag")).toBeVisible();
  await page.getByLabel("Tema (hashtag)").fill(`#${TEMA.toUpperCase()}`);
  await page.getByRole("button", { name: "Adicionar tema" }).click();
  await expect(page.getByText(`#${TEMA} adicionado ao radar.`)).toBeVisible();
  await expect(page.getByTestId("fontes")).toContainText(TEMA);
  // Vários temas de uma vez, inclusive um que já está no radar.
  await page.getByLabel("Tema (hashtag)").fill(`#${TEMA} #${TEMA}b,#${TEMA}c`);
  await page.getByRole("button", { name: "Adicionar tema" }).click();
  await expect(page.getByText(`#${TEMA}b, #${TEMA}c adicionados ao radar.`)).toBeVisible();
  await expect(page.getByTestId("fontes")).toContainText(`${TEMA}c`);

  // Perfil para modelar: entra na lista mesmo sem Zernio (a linha do perfil mostra o motivo).
  await page.getByLabel("Perfil do Instagram").fill("nome errado!");
  await page.getByRole("button", { name: "Adicionar perfil" }).click();
  await expect(page.getByText("não é um @ do Instagram")).toBeVisible();
  await page.getByLabel("Perfil do Instagram").fill(`@${MODELO}`);
  await page.getByRole("button", { name: "Adicionar perfil" }).click();
  await expect(page.getByText(`@${MODELO} adicionado aos perfis para modelar.`)).toBeVisible();
  await expect(page.getByTestId("perfis")).toContainText(MODELO);

  await page.getByLabel("Link da publicação").fill("https://www.instagram.com/exemplo/");
  await page.getByRole("button", { name: "Salvar referência" }).click();
  await expect(page.getByText(/Use o link de uma publicação/)).toBeVisible();
  await page.getByLabel("Link da publicação").fill(`https://www.instagram.com/${PERFIL}/reel/${CODE}/?igsh=abc`);
  await page.getByLabel("Visualizações").fill("120000");
  await page.getByLabel("Tema", { exact: true }).selectOption({ label: `#${TEMA}` });
  await page.getByLabel("O que chamou atenção?").fill("Gancho forte no início");
  await page.getByRole("button", { name: "Salvar referência" }).click();
  await expect(page.getByText("Referência salva no radar.")).toBeVisible();

  const refs = page.getByTestId("referencias");
  await expect(refs).toContainText(`@${PERFIL}`);
  await expect(refs).toContainText("120.000 visualizações");
  await expect(refs.locator(`a[href="https://www.instagram.com/reel/${CODE}/"]`)).toBeVisible();

  // Modelar roteiro: abre o Novo roteiro com o post como vídeo de referência (sem IA aqui, avisa e deixa o link preenchido).
  await expect(refs.getByRole("button", { name: "Virar ideia de post" })).toHaveCount(0);
  await refs.locator("li", { hasText: `@${PERFIL}` }).getByRole("link", { name: "Modelar roteiro" }).click();
  await expect(page).toHaveURL(/\/marketing\/metodo-rec\/roteiros\/novo\?radar=/);
  await expect(page.getByLabel("Link do Instagram")).toHaveValue(`https://www.instagram.com/reel/${CODE}/`);
  await expect(page.getByText("A IA não está disponível neste endereço. No sistema publicado ela já vem ligada.")).toBeVisible();
});

test("Método REC: aba Modelar abre o Novo roteiro com o vídeo de referência", async ({ page }) => {
  await loginAdmin(page);
  await page.goto("/marketing/metodo-rec");
  await page.getByRole("navigation", { name: "Método REC" }).getByRole("link", { name: "Modelar" }).click();
  await expect(page).toHaveURL(/\/marketing\/metodo-rec\/modelar$/);
  await page.getByLabel("Link do vídeo do Instagram").fill(`https://www.instagram.com/${PERFIL}/reel/M${CODE}/?igsh=x`);
  await page.getByRole("button", { name: "Modelar" }).click();
  await expect(page).toHaveURL(/\/marketing\/metodo-rec\/roteiros\/novo\?link=/);
  await expect(page.getByLabel("Link do Instagram")).toHaveValue(`https://www.instagram.com/reel/M${CODE}/`);
  await expect(page.getByText("A IA não está disponível neste endereço. No sistema publicado ela já vem ligada.")).toBeVisible();
});

test("Método REC: aba Modelar com a narração colada (sem link)", async ({ page }) => {
  await loginAdmin(page);
  await page.goto("/marketing/metodo-rec/modelar");
  await page.getByRole("button", { name: "Modelar" }).click();
  await expect(page.getByText("Cole o link do vídeo ou a narração.")).toBeVisible();
  const fala = "Três passos para o cabelo crescer: primeiro, não lave com água quente. Segundo, massageie o couro cabeludo.";
  await page.getByLabel("Narração do vídeo (se já tiver transcrito)").fill(fala);
  await page.getByRole("button", { name: "Modelar" }).click();
  await expect(page).toHaveURL(/\/marketing\/metodo-rec\/roteiros\/novo\?narracao=1$/);
  await expect(page.getByLabel("Fala do vídeo de referência")).toHaveValue(fala);
  await expect(page.getByLabel("Link do Instagram")).toHaveValue("");
});
