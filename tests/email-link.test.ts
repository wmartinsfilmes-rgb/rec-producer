import { describe, expect, it } from "vitest";
import { isEmail, mailtoLink } from "../src/lib/email-link";

describe("email-link", () => {
  it("monta o mailto com assunto e texto", () => {
    expect(mailtoLink("contato@exemplo.local", "Orçamento", "Olá, Ana!\nTudo bem?")).toBe("mailto:contato@exemplo.local?subject=Or%C3%A7amento&body=Ol%C3%A1%2C%20Ana!%0ATudo%20bem%3F");
    expect(mailtoLink("a@b.co", "", "")).toBe("mailto:a@b.co");
  });
  it("valida e-mail", () => {
    expect(isEmail("a@b.co")).toBe(true);
    expect(isEmail("a@b")).toBe(false);
  });
});
