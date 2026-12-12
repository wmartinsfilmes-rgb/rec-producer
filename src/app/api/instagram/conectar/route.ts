import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { authorizeUrl, instagramConfigured } from "@/lib/instagram";
import { perfilSelecionado } from "@/lib/instagram-perfis";
import { can, getCurrentUser } from "@/lib/session";

/** ?perfil=<id do cliente> conecta o Instagram daquele cliente; sem perfil, o da produtora. */
export async function GET(req: NextRequest) {
  const me = await getCurrentUser();
  if (!me || !can(me, "marketing", "editar")) return NextResponse.redirect(new URL("/sem-permissao", req.url));
  const { clientId } = await perfilSelecionado(req.nextUrl.searchParams.get("perfil") ?? undefined);
  if (!instagramConfigured()) return NextResponse.redirect(new URL(`/marketing/instagram?erro=config${clientId ? `&perfil=${clientId}` : ""}`, req.url));
  const state = randomBytes(16).toString("hex");
  const res = NextResponse.redirect(authorizeUrl(state));
  const opts = { httpOnly: true, secure: req.nextUrl.protocol === "https:", sameSite: "lax" as const, maxAge: 600, path: "/api/instagram" };
  res.cookies.set("ig_state", state, opts);
  res.cookies.set("ig_perfil", clientId ?? "rec", opts);
  return res;
}
