import { describe, expect, it } from "vitest";
import { findClientByName } from "../src/lib/client-name";

const clients = [{ id: "a", name: "Padaria São José Ltda", tradeName: "Padaria São José" }, { id: "b", name: "Ótica Visão", tradeName: null }];

describe("cliente pelo nome digitado", () => {
  it("ignora maiúsculas, acentos e espaços", () => {
    expect(findClientByName(clients, " PADARIA  sao jose ")?.id).toBe("a");
    expect(findClientByName(clients, "otica visao")?.id).toBe("b");
  });
  it("aceita a razão social", () => expect(findClientByName(clients, "Padaria São José Ltda")?.id).toBe("a"));
  it("não casa nome parcial nem vazio", () => {
    expect(findClientByName(clients, "Padaria")).toBeUndefined();
    expect(findClientByName(clients, " ")).toBeUndefined();
  });
});
