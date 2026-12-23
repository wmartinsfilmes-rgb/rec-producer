import { describe, expect, it } from "vitest";
import { findClientByName } from "../src/lib/client-name";

const clients = [{ id: "a", name: "Padaria São José Ltda", tradeName: "Padaria São José" }, { id: "b", name: "Ótica Visão", tradeName: null }];

describe("cliente pelo nome digitado", () => {
  it("ignora maiúsculas e espaços", () => {
    expect(findClientByName(clients, " PADARIA  SÃO JOSÉ ")?.id).toBe("a");
    expect(findClientByName(clients, "ótica visão")?.id).toBe("b");
  });
  it("não troca o que foi escrito: acento, razão social e nome parcial não casam", () => {
    for (const nome of ["Padaria Sao Jose", "Padaria São José Ltda", "Padaria", " "]) expect(findClientByName(clients, nome)).toBeUndefined();
  });
});
