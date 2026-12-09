import { describe, expect, it } from "vitest";
import { allPermissions, resolvePermissions, MODULE_KEYS, ACTIONS } from "../src/lib/permissions";

describe("resolvePermissions", () => {
  it("usa as permissões do perfil", () => {
    const p = resolvePermissions([{ module: "configuracoes", action: "ver" }], []);
    expect(p.has("configuracoes:ver")).toBe(true);
    expect(p.has("configuracoes:editar")).toBe(false);
  });

  it("ajuste individual concede e retira", () => {
    const p = resolvePermissions(
      [{ module: "configuracoes", action: "ver" }, { module: "configuracoes", action: "excluir" }],
      [
        { module: "configuracoes", action: "editar", allow: true },
        { module: "configuracoes", action: "excluir", allow: false },
      ],
    );
    expect(p.has("configuracoes:editar")).toBe(true);
    expect(p.has("configuracoes:excluir")).toBe(false);
  });

  it("qualquer ação implica ver o módulo", () => {
    const p = resolvePermissions([{ module: "dashboard", action: "exportar" }], []);
    expect(p.has("dashboard:ver")).toBe(true);
  });

  it("ignora módulos e ações desconhecidos", () => {
    const p = resolvePermissions([{ module: "inexistente", action: "ver" }, { module: "dashboard", action: "voar" }], []);
    expect(p.size).toBe(0);
  });

  it("allPermissions cobre todo módulo × ação", () => {
    expect(allPermissions()).toHaveLength(MODULE_KEYS.length * ACTIONS.length);
  });
});
