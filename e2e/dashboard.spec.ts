import http from "node:http";
import { expect, test } from "@playwright/test";
import { loginAdmin } from "./helpers";

// Previsão SIMULADA: o servidor sobe com PREVISAO_API_URL=http://127.0.0.1:4011/v1/forecast e o teste roda com E2E_PREVISAO=1.
test.describe.configure({ timeout: 90_000 });
test.use({ actionTimeout: 10_000 });

test("principal: sem a atividade recente, com urgências e previsão do tempo", async ({ page }) => {
  const mock = process.env.E2E_PREVISAO === "1";
  let server: http.Server | undefined;
  if (mock) {
    server = http.createServer((_req, res) => {
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({
        current: { temperature_2m: 27.4, apparent_temperature: 29.1, relative_humidity_2m: 61, wind_speed_10m: 9.8, weather_code: 2 },
        daily: { time: ["2031-01-01", "2031-01-02", "2031-01-03", "2031-01-04", "2031-01-05"], weather_code: [2, 61, 95, 0, 3], temperature_2m_max: [30, 25, 24, 31, 28], temperature_2m_min: [19, 18, 17, 20, 19], precipitation_probability_max: [10, 80, 90, 0, 20] },
      }));
    });
    await new Promise<void>((r) => server!.listen(4011, "127.0.0.1", r));
  }
  try {
    await loginAdmin(page);
    // conta a receber vencida (fictícia) para aparecer nas urgências
    await page.goto("/financeiro/lancamentos/novo?competencia=2020-01");
    await page.getByLabel("Descrição").fill(`Vencida ${Date.now()}`);
    await page.getByLabel("Valor (R$)").fill("100,00");
    await page.getByLabel("Vencimento").fill("2020-01-10");
    await page.getByRole("button", { name: "Salvar" }).first().click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Vencida");

    await page.goto("/");
    await expect(page.getByText("Atividade recente no sistema")).toHaveCount(0);
    const urg = page.getByTestId("urgencias");
    await expect(urg.getByRole("link", { name: /Contas a receber vencidas/ })).toHaveAttribute("href", "/financeiro/a-receber?situacao=vencido");

    const prev = page.getByTestId("previsao");
    await expect(prev).toContainText("previsão do tempo");
    if (mock) {
      await expect(prev).toContainText("Arapongas/PR");
      await expect(prev).toContainText("27°");
      await expect(prev).toContainText("Parcialmente nublado");
      await expect(prev).toContainText("Bom para gravações externas.");
      await expect(prev.locator("li")).toHaveCount(5);
    }
  } finally {
    server?.close();
  }
});
