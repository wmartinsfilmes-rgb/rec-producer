import { expect, test } from "@playwright/test";
import { loginAdmin } from "./helpers";

test.use({ actionTimeout: 10_000 });

test("olhinho esconde e mostra os valores em R$ e lembra a escolha", async ({ page }) => {
  await loginAdmin(page);
  await page.goto(`/financeiro/${new Date().getUTCFullYear()}`);
  const valor = page.locator(".valor").first();
  await expect(valor).toContainText("R$");
  const blur = () => valor.evaluate((el) => getComputedStyle(el).filter);
  expect(await blur()).toBe("none");

  await page.getByRole("button", { name: "Esconder valores" }).click();
  await expect.poll(blur).toContain("blur");
  await page.reload();
  await expect(page.getByRole("button", { name: "Mostrar valores" })).toBeVisible();
  await expect.poll(blur).toContain("blur");

  await page.goto("/comercial/vendas");
  await expect.poll(() => page.locator(".valor").first().evaluate((el) => getComputedStyle(el).filter)).toContain("blur");

  await page.getByRole("button", { name: "Mostrar valores" }).click();
  await expect.poll(() => page.locator(".valor").first().evaluate((el) => getComputedStyle(el).filter)).toBe("none");
});
