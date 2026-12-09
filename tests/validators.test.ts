import { describe, expect, it } from "vitest";
import { formatCpf, formatPhone, isValidCpf, optionalCpf, optionalDate, optionalPhone } from "../src/lib/validators";

describe("CPF", () => {
  it("aceita CPF com dígitos verificadores corretos", () => {
    expect(isValidCpf("529.982.247-25")).toBe(true);
    expect(isValidCpf("52998224725")).toBe(true);
  });
  it("recusa dígito errado, repetidos e tamanho errado", () => {
    expect(isValidCpf("529.982.247-24")).toBe(false);
    expect(isValidCpf("111.111.111-11")).toBe(false);
    expect(isValidCpf("123")).toBe(false);
  });
  it("normaliza para dígitos e formata", () => {
    expect(optionalCpf.parse("529.982.247-25")).toBe("52998224725");
    expect(optionalCpf.parse("")).toBeUndefined();
    expect(formatCpf("52998224725")).toBe("529.982.247-25");
  });
});

describe("telefone", () => {
  it("exige DDD e formata", () => {
    expect(optionalPhone.parse("(43) 99999-0000")).toBe("43999990000");
    expect(optionalPhone.safeParse("9999-0000").success).toBe(false);
    expect(formatPhone("43999990000")).toBe("(43) 99999-0000");
    expect(formatPhone("4332520000")).toBe("(43) 3252-0000");
  });
});

describe("datas", () => {
  it("converte input date para UTC", () => {
    expect(optionalDate.parse("2026-12-09")).toEqual(new Date("2026-12-09T00:00:00Z"));
    expect(optionalDate.parse("")).toBeUndefined();
    expect(optionalDate.safeParse("09/12/2026").success).toBe(false);
  });
});

import { formatCnpj, isValidCnpj, optionalCep } from "../src/lib/validators";

describe("CNPJ e CEP", () => {
  it("valida CNPJ", () => {
    expect(isValidCnpj("11.222.333/0001-81")).toBe(true);
    expect(isValidCnpj("11.222.333/0001-80")).toBe(false);
    expect(isValidCnpj("00.000.000/0000-00")).toBe(false);
    expect(formatCnpj("11222333000181")).toBe("11.222.333/0001-81");
  });
  it("valida CEP", () => {
    expect(optionalCep.parse("86700-000")).toBe("86700000");
    expect(optionalCep.safeParse("8670").success).toBe(false);
  });
});
