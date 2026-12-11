import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  workers: 1,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : undefined,
    screenshot: "only-on-failure",
  },
  // fase1 define a senha do administrador usada pelos outros testes, então roda primeiro.
  projects: [
    { name: "fase1", testMatch: /fase1\.spec\.ts/ },
    { name: "demais", testIgnore: /fase1\.spec\.ts/, dependencies: ["fase1"] },
  ],
});
