import { expect, test } from "@playwright/test";
import { loginAdmin } from "./helpers";

// Somente arquivos fictícios gerados no próprio teste.
test.describe.configure({ timeout: 120_000 });
test.use({ actionTimeout: 10_000 });

const run = Date.now();
// PNG 1×1 válido
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const day = () => new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);

test("calendário: clicar no dia abre o post com anexos e prévia no padrão Instagram", async ({ page }) => {
  await loginAdmin(page);
  const today = day();
  await page.goto("/marketing/calendario");
  await page.locator(`[data-day="${today}"]`).getByRole("link", { name: /Novo post em/ }).click({ position: { x: 12, y: 12 } });
  await expect(page).toHaveURL(new RegExp(`/marketing/instagram/novo\\?data=${today}`));
  await expect(page.getByLabel("Data e hora da postagem")).toHaveValue(`${today}T18:00`);

  await page.getByLabel("Título do post").fill(`Carrossel ${run}`);
  await page.getByLabel("Formato").selectOption({ label: "Carrossel" });
  await page.getByLabel("Legenda").fill("Bastidores do dia de gravação #produtora #video");
  const preview = page.getByTestId("previa-instagram");
  await expect(preview).toContainText("Bastidores do dia de gravação");
  await expect(page.getByText("2 de 30 hashtags")).toBeVisible();

  // arquivo de formato errado é recusado
  await page.getByLabel("Anexar foto ou vídeo").setInputFiles({ name: "texto.txt", mimeType: "text/plain", buffer: Buffer.from("x") });
  await expect(page.getByText(/texto\.txt: Formato não aceito/)).toBeVisible();

  await page.getByLabel("Anexar foto ou vídeo").setInputFiles([
    { name: "foto1.png", mimeType: "image/png", buffer: PNG },
    { name: "video1.mp4", mimeType: "video/mp4", buffer: Buffer.from("video ficticio para teste") },
  ]);
  await expect(page.getByText("2 de 10")).toBeVisible();
  await expect(preview.getByText("1/2")).toBeVisible();
  await page.getByRole("button", { name: "Salvar post" }).click();
  await expect(page).toHaveURL(/\/marketing\/calendario/);

  const chip = page.locator(`[data-day="${today}"]`).getByRole("link", { name: new RegExp(`Carrossel ${run}`) });
  await expect(chip).toBeVisible();
  await chip.click();
  await expect(page.getByRole("list", { name: "Arquivos do post" }).getByRole("listitem")).toHaveCount(2);
  // a foto salva é servida pelo sistema
  const src = await page.getByTestId("previa-instagram").locator("img").getAttribute("src");
  const res = await page.request.get(src!);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toBe("image/png");

  // remover o vídeo
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Remover video1.mp4" }).click({ force: true });
  await expect(page.getByRole("list", { name: "Arquivos do post" }).getByRole("listitem")).toHaveCount(1);

  // Reels aceita 1 arquivo: com 1 já anexado, o campo de anexo some
  await page.getByLabel("Formato").selectOption({ label: "Reels" });
  await expect(page.getByLabel("Anexar foto ou vídeo")).toHaveCount(0);
});

test("upload sem login é recusado", async ({ request }) => {
  const r = await request.post("/api/marketing/midia?post=x&nome=a.png", { headers: { "content-type": "image/png" }, data: PNG });
  expect(r.status()).toBe(403);
});

test("post: aba Texto da gravação salva separada da legenda", async ({ page }) => {
  await loginAdmin(page);
  await page.goto(`/marketing/instagram/novo?data=${day()}&voltar=/marketing/calendario`);
  await page.getByLabel("Título do post").fill(`Gravação ${run}`);
  await page.getByLabel("Legenda").fill("Legenda fictícia do vídeo #teste");
  await page.getByRole("tab", { name: "Texto da gravação" }).click();
  await expect(page.getByLabel("Legenda")).toBeHidden();
  await page.getByLabel("Texto da gravação").fill("Primeira frase falada.\nSegunda frase falada.");
  // o texto da gravação não aparece na prévia do Instagram
  await expect(page.getByTestId("previa-instagram")).toContainText("Legenda fictícia do vídeo");
  await expect(page.getByTestId("previa-instagram")).not.toContainText("frase falada");
  await page.getByRole("button", { name: "Salvar post" }).click();
  await expect(page).toHaveURL(/\/marketing\/calendario/);

  await page.locator(`[data-day="${day()}"]`).getByRole("link", { name: new RegExp(`Gravação ${run}`) }).click();
  await expect(page.getByLabel("Legenda")).toHaveValue("Legenda fictícia do vídeo #teste");
  await page.getByRole("tab", { name: "Texto da gravação" }).click();
  await expect(page.getByLabel("Texto da gravação")).toHaveValue(/Primeira frase falada\.\r?\nSegunda frase falada\./);
});
