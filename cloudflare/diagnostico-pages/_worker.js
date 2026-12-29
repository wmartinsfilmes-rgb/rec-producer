// Endereço neutro do diagnóstico de perfil (projeto do Cloudflare Pages, grátis, <nome>.pages.dev).
// Entrega a página pública /diagnostico do sistema sem mostrar o endereço app.recproducer.com.br.
// Só passa o que a página usa: login e telas internas nunca aparecem por aqui.
// Publicar: painel do Cloudflare > Workers & Pages > Create > Pages, ligado a este repositório, com esta pasta como raiz e sem comando de build.
const SISTEMA = "https://app.recproducer.com.br";
const LIBERADO = /^\/(diagnostico(\/.*)?|privacidade|_next\/static\/.+|api\/diagnostico(\/(perfil|analise))?)$/;

const proxy = {
  async fetch(request) {
    const url = new URL(request.url);
    const caminho = url.pathname === "/" ? "/diagnostico" : url.pathname;
    if (!LIBERADO.test(caminho)) return new Response("Página não encontrada.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
    if (!["GET", "HEAD", "POST"].includes(request.method)) return new Response(null, { status: 405 });

    const headers = new Headers(request.headers);
    for (const h of ["cookie", "host", "origin", "referer"]) headers.delete(h);
    headers.set("x-diagnostico-pages", "1"); // o sistema não redireciona este pedido de volta para cá
    const res = await fetch(SISTEMA + caminho + url.search, { method: request.method, headers, body: request.method === "POST" ? request.body : undefined, redirect: "manual" });
    if (res.status >= 300 && res.status < 400 && res.status !== 304) return new Response("Página não encontrada.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
    const saida = new Response(res.body, res);
    saida.headers.delete("set-cookie");
    return saida;
  },
};

export default proxy;
