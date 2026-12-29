import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

// Verificação otimista: sem cookie de sessão, vai para o login.
// A verificação real (sessão válida, usuário ativo, permissões) acontece no servidor.
const PUBLIC = ["/entrar", "/esqueci-senha", "/redefinir-senha", "/instalacao", "/api/auth", "/privacidade", "/termos", "/calendario-cliente", "/api/calendario-cliente", "/api/radar/atualizar", "/diagnostico", "/api/diagnostico"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PUBLIC.some((p) => pathname === p || pathname.startsWith(p + "/"))) return NextResponse.next();
  if (!getSessionCookie(request)) {
    const url = new URL("/entrar", request.url);
    if (pathname !== "/") url.searchParams.set("voltar", pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  // api/marketing/midia fica de fora: o envio de vídeos é grande e a rota confere a sessão sozinha.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/marketing/midia|.*\\.(?:png|jpg|svg|ico|webp)$).*)"],
};
