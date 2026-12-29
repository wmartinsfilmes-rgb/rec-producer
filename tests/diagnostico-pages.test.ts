import { afterEach, describe, expect, it, vi } from "vitest";
// @ts-expect-error arquivo .js do Cloudflare Pages, sem tipos
import proxy from "../cloudflare/diagnostico-pages/_worker.js";

const pedir = (caminho: string, init?: RequestInit) => proxy.fetch(new Request(`https://neutro.pages.dev${caminho}`, init)) as Promise<Response>;
afterEach(() => vi.unstubAllGlobals());

describe("endereço neutro do diagnóstico", () => {
  it("entrega o diagnóstico, sem repassar cookie", async () => {
    const f = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => new Response("ok", { headers: { "set-cookie": "a=1" } }));
    vi.stubGlobal("fetch", f);
    const res = await pedir("/?utm_source=ig", { headers: { cookie: "sessao=1" } });
    expect(res.status).toBe(200);
    expect(res.headers.has("set-cookie")).toBe(false);
    expect(f.mock.calls[0][0]).toBe("https://app.recproducer.com.br/diagnostico?utm_source=ig");
    const h = f.mock.calls[0][1].headers as Headers;
    expect([h.has("cookie"), h.get("x-diagnostico-pages")]).toEqual([false, "1"]);
  });
  it("não abre o resto do sistema nem repassa redirecionamento", async () => {
    const f = vi.fn(async () => new Response(null, { status: 307, headers: { location: "https://app.recproducer.com.br/entrar" } }));
    vi.stubGlobal("fetch", f);
    for (const c of ["/entrar", "/marketing", "/api/clientes/csv", "/api/auth/sign-in/email", "/diagnosticos"]) expect((await pedir(c)).status).toBe(404);
    expect(f).not.toHaveBeenCalled();
    const res = await pedir("/diagnostico");
    expect([res.status, res.headers.has("location")]).toEqual([404, false]);
  });
});
