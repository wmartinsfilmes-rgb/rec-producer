import http from "node:http";
import { expect, test } from "@playwright/test";
import { loginAdmin } from "./helpers";

// Asaas SIMULADO: o servidor do sistema precisa subir com
// ASAAS_API_KEY=chave-de-teste ASAAS_BASE_URL=http://127.0.0.1:4010/v3 e o teste rodar com E2E_ASAAS=1.
test.skip(process.env.E2E_ASAAS !== "1", "rode com E2E_ASAAS=1 e o Asaas simulado");
test.describe.configure({ timeout: 120_000 });
test.use({ actionTimeout: 10_000 });

const run = Date.now();
function cnpj() {
  const b = String(run).slice(-8).padStart(8, "1").split("").map(Number).concat([0, 0, 0, 1]);
  const dv = (n: number[]) => {
    const w = n.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const r = n.reduce((s, d, i) => s + d * w[i], 0) % 11;
    return r < 2 ? 0 : 11 - r;
  };
  const d1 = dv(b);
  const d2 = dv([...b, d1]);
  return [...b, d1, d2].join("");
}

test("Asaas: boleto/Pix da venda, nova cobrança pelo cliente e baixa ao conferir", async ({ page }) => {
  const calls: { method: string; url: string; token?: string; body: Record<string, unknown> }[] = [];
  const server = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      calls.push({ method: req.method!, url: req.url!, token: req.headers["access_token"] as string, body: raw ? JSON.parse(raw) : {} });
      res.setHeader("content-type", "application/json");
      if (req.url!.startsWith("/v3/customers") && req.method === "GET") return res.end(JSON.stringify({ data: [] }));
      if (req.url === "/v3/customers") return res.end(JSON.stringify({ id: "cus_teste" }));
      if (req.url === "/v3/payments") {
        const n = calls.filter((c) => c.url === "/v3/payments").length;
        return res.end(JSON.stringify({ id: `pay_${run}_${n}`, status: "PENDING", bankSlipUrl: `https://sandbox.asaas.com/b/pdf/${run}_${n}`, invoiceUrl: `https://sandbox.asaas.com/i/${run}_${n}` }));
      }
      if (/^\/v3\/payments\/[^/]+\/pixQrCode$/.test(req.url!)) return res.end(JSON.stringify({ payload: `00020126PIX${run}`, encodedImage: "", expirationDate: "2032-01-01" }));
      if (/^\/v3\/payments\/[^/]+$/.test(req.url!)) return res.end(JSON.stringify({ id: req.url!.split("/").pop(), status: "RECEIVED", paymentDate: "2031-06-08", value: 350 }));
      res.statusCode = 404;
      res.end("{}");
    });
  });
  await new Promise<void>((r) => server.listen(4010, "127.0.0.1", r));
  try {
    await loginAdmin(page);
    const CLIENTE = `Cliente Boleto ${run} Ltda`;
    await page.goto("/clientes/novo");
    await page.getByLabel("Razão social").fill(CLIENTE);
    await page.getByLabel("CNPJ").fill(cnpj());
    await page.getByRole("button", { name: "Salvar cliente" }).click();
    await expect(page.getByText("Cliente cadastrado.")).toBeVisible();

    await page.goto("/comercial/vendas/novo");
    await page.getByLabel("Cliente").selectOption({ label: CLIENTE });
    await page.getByLabel("Descrição").fill(`Vídeo boleto ${run}`);
    await page.getByLabel("Valor total (R$)").fill("1.000,00");
    await page.getByLabel("Forma de pagamento").selectOption("Boleto");
    await page.getByRole("button", { name: "Salvar venda" }).click();
    await page.getByLabel("Parcelas").fill("2");
    await page.getByLabel("1º vencimento").fill("2031-06-10");
    await page.getByRole("button", { name: "Lançar em Contas a receber" }).click();
    await expect(page.getByText("Recebido R$ 0,00 de R$ 1.000,00.")).toBeVisible();

    await page.goto(`/financeiro/a-receber?q=Vídeo boleto ${run}`);
    const row = page.getByRole("row").filter({ hasText: "1/2" });
    await row.getByRole("button", { name: "Gerar boleto/Pix" }).click();
    await expect(row.getByRole("link", { name: /Ver cobrança/ })).toHaveAttribute("href", `https://sandbox.asaas.com/i/${run}_1`);

    const pay = calls.find((c) => c.url === "/v3/payments")!;
    expect(pay.token).toBe("chave-de-teste");
    expect(pay.body).toMatchObject({ customer: "cus_teste", billingType: "BOLETO", value: 500, dueDate: "2031-06-10" });
    expect(calls.find((c) => c.url === "/v3/customers")!.body).toMatchObject({ name: CLIENTE });

    // o link fica salvo: na venda também aparece
    await page.reload();
    await expect(page.getByRole("row").filter({ hasText: "1/2" }).getByRole("link", { name: /Ver cobrança/ })).toBeVisible();

    // Nova cobrança avulsa pela ficha do cliente: cria a conta a receber e a cobrança com Pix
    await page.goto("/clientes");
    await page.getByRole("link", { name: CLIENTE }).first().click();
    await page.getByRole("link", { name: "Cobrar (boleto/Pix)" }).click();
    await expect(page.getByLabel("Cliente")).toHaveValue(/.+/);
    await page.getByLabel("Descrição").fill(`Diária extra ${run}`);
    await page.getByLabel("Valor (R$)").fill("350,00");
    await page.getByLabel("Vencimento").fill("2031-06-20");
    await page.getByRole("button", { name: "Gerar cobrança" }).click();
    await expect(page.getByText("Cobrança gerada no Asaas.")).toBeVisible();
    await expect(page.getByText("Aguardando pagamento")).toBeVisible();
    await expect(page.getByRole("button", { name: "Copiar Pix copia e cola" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Página de pagamento/ })).toHaveAttribute("href", `https://sandbox.asaas.com/i/${run}_2`);
    expect(calls.filter((c) => c.url === "/v3/payments")[1].body).toMatchObject({ customer: "cus_teste", billingType: "BOLETO", value: 350, dueDate: "2031-06-20" });
    expect(calls.filter((c) => c.url === "/v3/customers")).toHaveLength(1); // cliente reaproveitado

    // Conferir pagamento: o Asaas diz que foi pago e o lançamento recebe a baixa
    await page.getByRole("button", { name: "Conferir pagamento no Asaas" }).click();
    await expect(page.getByText("Lançamento marcado como recebido.")).toBeVisible();
    await page.reload();
    await expect(page.getByText("08/06/2031")).toBeVisible();
  } finally {
    server.close();
  }
});
