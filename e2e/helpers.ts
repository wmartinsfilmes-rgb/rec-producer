import { expect, type Page } from "@playwright/test";

export const ADMIN = process.env.E2E_ADMIN_EMAIL ?? "admin@teste.local";
export const PASS = "SenhaDeTeste#2026"; // definida em fase1.spec.ts

export async function loginAdmin(page: Page) {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(ADMIN);
  await page.getByLabel("Senha").fill(PASS);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL("/");
}

/** CPF fictício com dígitos válidos, derivado de um número. */
export function fakeCpf(n: number) {
  const base = String(n).slice(-9).padStart(9, "1").split("").map(Number);
  const dig = (arr: number[]) => {
    const s = arr.reduce((acc, d, i) => acc + d * (arr.length + 1 - i), 0);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  const d1 = dig(base);
  return [...base, d1, dig([...base, d1])].join("");
}

/** CNPJ fictício com dígitos válidos, derivado de um número. */
export function fakeCnpj(n: number) {
  const base = (String(n).slice(-8).padStart(8, "2") + "0001").split("").map(Number);
  const dig = (arr: number[], w: number[]) => {
    const r = arr.reduce((acc, d, i) => acc + d * w[i], 0) % 11;
    return r < 2 ? 0 : 11 - r;
  };
  const d1 = dig(base, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = dig([...base, d1], [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return [...base, d1, d2].join("");
}
