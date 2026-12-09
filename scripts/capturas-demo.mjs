// Capturas de todas as telas, com o banco de DEMONSTRAÇÃO (scripts/demo-seed.ts).
// Uso: servidor em http://localhost:3002 apontando para o banco de demonstração, depois
//      node scripts/capturas-demo.mjs /pasta/de/saida
import { chromium } from "@playwright/test";
import ExcelJS from "exceljs";
import fs from "node:fs";

const base = process.env.DEMO_URL ?? "http://localhost:3002";
const out = process.argv[2] ?? "/tmp/galeria";
fs.mkdirSync(`${out}/img`, { recursive: true });
const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
const p = await ctx.newPage();
const shots = [];
async function shot(name, title, mod, full = true) {
  await p.waitForLoadState("networkidle");
  await p.waitForTimeout(300);
  if (full) {
    const h = await p.evaluate(() => document.documentElement.scrollHeight);
    await p.setViewportSize({ width: 1440, height: Math.max(900, h) });
    await p.waitForTimeout(300);
  }
  await p.screenshot({ path: `${out}/img/${name}.jpg`, type: "jpeg", quality: 78 });
  await p.setViewportSize({ width: 1440, height: 900 });
  shots.push({ name, title, mod, url: new URL(p.url()).pathname });
}
const go = (u) => p.goto(base + u);

await go("/entrar"); await shot("entrar", "Login", "Acesso", false);
await go("/esqueci-senha"); await shot("esqueci-senha", "Recuperar senha", "Acesso", false);
await go("/entrar");
await p.getByLabel("E-mail").fill("demo@exemplo.local");
await p.getByLabel("Senha").fill("Demonstracao#2026");
await p.getByRole("button", { name: "Entrar" }).click();
await p.waitForURL(base + "/");
await shot("dashboard", "Dashboard", "Dashboard");
await p.keyboard.press("Control+k"); await p.keyboard.type("fin");
await shot("busca", "Busca rápida (Ctrl+K)", "Dashboard", false);
await p.keyboard.press("Escape");

await go("/clientes"); await shot("clientes", "Lista de clientes com filtros", "Clientes");
await p.getByRole("link", { name: "Padaria Exemplo" }).first().click(); await shot("cliente", "Ficha do cliente: contatos e histórico", "Clientes");
await go("/clientes/novo"); await shot("cliente-novo", "Novo cliente (PF ou PJ)", "Clientes");

await go("/comercial/orcamentos"); await shot("orcamentos", "Orçamentos", "Comercial");
await p.locator("tbody a").filter({ hasText: "Construtora" }).first().click(); await shot("orcamento", "Orçamento: itens, totais, aprovação", "Comercial");
const qid = p.url().split("/").pop();
await go(`/imprimir/orcamento/${qid}`); await shot("orcamento-impressao", "Orçamento para imprimir ou salvar em PDF", "Comercial");
await go("/comercial/orcamentos/novo"); await p.getByLabel("Do catálogo").first().selectOption({ index: 1 }); await shot("orcamento-novo", "Novo orçamento com itens do catálogo", "Comercial");
await go("/comercial/vendas"); await shot("vendas", "Vendas", "Comercial");
await p.locator("tbody a").first().click(); await shot("venda", "Venda: parcelas a receber e contratos", "Comercial");
await go("/comercial/contratos"); await shot("contratos", "Contratos", "Comercial");
await go("/comercial/catalogo"); await shot("catalogo", "Serviços e produtos", "Comercial");
await go("/comercial/catalogo/novo"); await shot("catalogo-novo", "Novo serviço ou produto", "Comercial");

const now = new Date(Date.now() - 3 * 3600e3);
const y = now.getUTCFullYear(), m = now.getUTCMonth() + 1;
await go(`/financeiro/${y}`); await shot("fin-ano", `Visão do ano, com os 12 meses`, "Financeiro");
await go(`/financeiro/${y}/${m}`); await shot("fin-mes", "Visão do mês, no formato da planilha", "Financeiro");
await p.locator("tbody a").first().click(); await shot("fin-lancamento", "Lançamento: edição, baixa, custos ligados", "Financeiro");
await go(`/financeiro/lancamentos/novo?competencia=${y}-${String(m).padStart(2, "0")}`);
await p.getByLabel("Parcelas").fill("3"); await shot("fin-novo", "Novo lançamento (com parcelas)", "Financeiro");
await go("/financeiro/a-receber"); await shot("fin-receber", "Contas a receber", "Financeiro");
await go("/financeiro/a-pagar"); await shot("fin-pagar", "Contas a pagar", "Financeiro");
await go("/financeiro/contas"); await shot("fin-contas", "Contas e categorias", "Financeiro");
const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet("Março 2025");
ws.getCell("B3").value = new Date(Date.UTC(2025, 2, 1));
ws.getRow(4).values = ["Data", "cliente:", "receita:", "despesas:", "saída:", "local de pg", "nf"];
ws.getRow(5).values = [new Date(Date.UTC(2025, 2, 5)), "Cliente Exemplo 1/2", 2000, "Drone", 300, "C6", "SIM"];
ws.getRow(6).values = [new Date(Date.UTC(2025, 1, 20)), "Outro Exemplo", 1500, null, null, "Asaas", "NÃO"];
ws.getRow(7).values = [null, "Total Fat", 3500, "Total Cust", 300];
await go("/financeiro/importar");
await p.getByLabel("Planilha de controle (.xlsx)").setInputFiles({ name: "planilha-exemplo.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: Buffer.from(await wb.xlsx.writeBuffer()) });
await p.getByRole("button", { name: "Ler planilha e conferir" }).click();
await p.getByText(/linhas, que viram/).waitFor();
await p.getByText(/com observação/).click();
await shot("fin-importar", "Importar planilha: conferência antes de gravar", "Financeiro");

await go("/administrativo/funcionarios"); await shot("funcionarios", "Funcionários", "Administrativo");
await p.locator("tbody a").first().click(); await shot("funcionario", "Ficha do funcionário", "Administrativo");
await go("/administrativo/departamentos"); await shot("departamentos", "Departamentos", "Administrativo");

await go("/configuracoes/usuarios"); await shot("usuarios", "Usuários", "Configurações");
await p.locator("tbody a").filter({ hasText: "Bruno" }).first().click(); await shot("usuario", "Usuário: perfil, permissões individuais e acesso", "Configurações");
await go("/configuracoes/perfis"); await shot("perfis", "Perfis", "Configurações");
await p.locator("main a").filter({ hasText: "Produção" }).first().click(); await shot("perfil", "Permissões do perfil por módulo", "Configurações");
await go("/configuracoes/atividades"); await shot("atividades", "Registro de atividades", "Configurações");
await go("/configuracoes/meu-perfil"); await shot("meu-perfil", "Meu perfil e senha", "Configurações");

const mob = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, storageState: await ctx.storageState() });
const mp = await mob.newPage();
await mp.goto(`${base}/financeiro/${y}`); await mp.waitForTimeout(600);
await mp.screenshot({ path: `${out}/img/celular-financeiro.jpg`, type: "jpeg", quality: 78 });
shots.push({ name: "celular-financeiro", title: "Financeiro no celular", mod: "No celular", mobile: true });
await mp.getByRole("button", { name: /menu/i }).first().click(); await mp.waitForTimeout(400);
await mp.screenshot({ path: `${out}/img/celular-menu.jpg`, type: "jpeg", quality: 78 });
shots.push({ name: "celular-menu", title: "Menu no celular", mod: "No celular", mobile: true });
fs.writeFileSync(`${out}/shots.json`, JSON.stringify(shots, null, 1));
await b.close();
