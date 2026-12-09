import { expect, test, type Page } from "@playwright/test";

const ADMIN = process.env.E2E_ADMIN_EMAIL ?? "admin@teste.local";
const PASS = "SenhaDeTeste#2026"; // definida em fase1.spec.ts
const run = Date.now();
const DEPT = `Edição ${run}`;
const DEPT2 = `Captação ${run}`;
const EMP = `Funcionário Teste ${run}`;
// CPF gerado com dígitos válidos a partir do número da execução, para não colidir entre execuções
function cpfFrom(n: number) {
  const base = String(n).slice(-9).padStart(9, "1").split("").map(Number);
  const dig = (arr: number[]) => { const s = arr.reduce((acc, d, i) => acc + d * (arr.length + 1 - i), 0); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  const d1 = dig(base); const d2 = dig([...base, d1]);
  return [...base, d1, d2].join("");
}
const CPF = cpfFrom(run);

async function login(page: Page) {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(ADMIN);
  await page.getByLabel("Senha").fill(PASS);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL("/");
}

test.describe.configure({ mode: "serial" });

test("departamentos e funcionários: cadastro, edição, filtros, exportação e exclusão", async ({ page }) => {
  await login(page);

  // Menu mostra o Administrativo
  await expect(page.getByRole("link", { name: "Funcionários" })).toBeVisible();

  // Departamentos
  for (const name of [DEPT, DEPT2]) {
    await page.goto("/administrativo/departamentos/novo");
    await page.getByLabel("Nome").fill(name);
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByText("Departamento criado.")).toBeVisible();
  }
  // nome repetido é recusado (sem diferenciar maiúsculas)
  await page.goto("/administrativo/departamentos/novo");
  await page.getByLabel("Nome").fill(DEPT.toUpperCase());
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Já existe um departamento com este nome.")).toBeVisible();

  // Funcionário: validações
  await page.goto("/administrativo/funcionarios/novo");
  await page.getByLabel("Nome completo").fill(EMP);
  await page.getByLabel("CPF").fill("111.111.111-11");
  await page.getByLabel("Telefone").fill("9999");
  await page.getByLabel("Status").selectOption("DESLIGADO");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("CPF inválido.")).toBeVisible();
  await expect(page.getByText("Telefone com DDD: 10 ou 11 dígitos.")).toBeVisible();
  await expect(page.getByText("Informe a data de desligamento.")).toBeVisible();
  await expect(page.getByLabel("Nome completo")).toHaveValue(EMP);

  // Funcionário: cadastro válido
  await page.getByLabel("CPF").fill(CPF);
  await page.getByLabel("Telefone").fill("(43) 99999-0000");
  await page.getByLabel("Status").selectOption("ATIVO");
  await page.getByLabel("Cargo").fill("Editor de vídeo");
  await page.getByLabel("Departamento").selectOption({ label: DEPT });
  await page.getByLabel("Vínculo").selectOption("PJ");
  await page.getByLabel("Admissão").fill("2026-01-05");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Funcionário cadastrado.")).toBeVisible();
  const empUrl = page.url();
  await expect(page.getByLabel("CPF")).toHaveValue(CPF.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4"));

  // CPF repetido
  await page.goto("/administrativo/funcionarios/novo");
  await page.getByLabel("Nome completo").fill("Outra Pessoa");
  await page.getByLabel("CPF").fill(CPF);
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Já existe um funcionário com este CPF.")).toBeVisible();

  // Responsável do departamento
  await page.goto("/administrativo/departamentos");
  await page.getByRole("link", { name: DEPT, exact: true }).click();
  await page.getByLabel("Responsável").selectOption({ label: EMP });
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Departamento salvo.")).toBeVisible();
  await expect(page.getByRole("link", { name: EMP })).toBeVisible();
  // o mesmo funcionário não pode ser responsável por dois departamentos
  await page.goto("/administrativo/departamentos");
  await page.getByRole("link", { name: DEPT2, exact: true }).click();
  await page.getByLabel("Responsável").selectOption({ label: EMP });
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText(`já é responsável por ${DEPT}`)).toBeVisible();

  // Departamento com funcionário não pode ser excluído
  await page.goto("/administrativo/departamentos");
  await page.getByRole("link", { name: DEPT, exact: true }).click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Excluir departamento" }).click();
  await expect(page.getByText(/Mova-os para outro departamento/)).toBeVisible();

  // Edição muda o departamento e aparece no histórico
  await page.goto(empUrl);
  await page.getByLabel("Departamento").selectOption({ label: DEPT2 });
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Funcionário salvo.")).toBeVisible();
  await page.reload();
  await expect(page.getByText(`Alterou o funcionário ${EMP}`)).toBeVisible();

  // Filtros
  await page.goto(`/administrativo/funcionarios?q=${CPF.slice(0, 6)}`);
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.goto(`/administrativo/funcionarios?q=${encodeURIComponent(EMP)}&vinculo=CLT`);
  await expect(page.getByText("Nenhum funcionário encontrado com esses filtros.")).toBeVisible();

  // Exportação
  const csv = await page.request.get(`/api/funcionarios/csv?q=${encodeURIComponent(EMP)}`);
  expect(csv.status()).toBe(200);
  const text = await csv.text();
  expect(text).toContain(EMP);
  expect(text).toContain("Editor de vídeo");
  expect(text).toContain(DEPT2);

  // Exclusão
  await page.goto(empUrl);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Excluir funcionário" }).click();
  await expect(page).toHaveURL(/\/administrativo\/funcionarios$/);
  await page.goto(`/administrativo/funcionarios?q=${encodeURIComponent(EMP)}`);
  await expect(page.locator("tbody tr")).toHaveCount(0);
  // o CPF fica livre de novo depois da exclusão
  await page.goto("/administrativo/funcionarios/novo");
  await page.getByLabel("Nome completo").fill(EMP);
  await page.getByLabel("CPF").fill(CPF);
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Funcionário cadastrado.")).toBeVisible();

  // Departamento vazio pode ser excluído
  await page.goto("/administrativo/departamentos");
  await page.getByRole("link", { name: DEPT, exact: true }).click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Excluir departamento" }).click();
  await expect(page).toHaveURL(/\/administrativo\/departamentos$/);
  await expect(page.getByRole("link", { name: DEPT, exact: true })).toHaveCount(0);
});
