import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { googleAuthorizeUrl, googleConfigured } from "@/lib/google-calendar";
import { can, getCurrentUser } from "@/lib/session";

export async function GET(req: NextRequest) {
  const me = await getCurrentUser();
  if (!me || !can(me, "agenda", "editar")) return NextResponse.redirect(new URL("/sem-permissao", req.url));
  if (!googleConfigured()) return NextResponse.redirect(new URL("/agenda?google=config", req.url));
  const state = randomBytes(16).toString("hex");
  const res = NextResponse.redirect(googleAuthorizeUrl(state));
  res.cookies.set("g_state", state, { httpOnly: true, secure: req.nextUrl.protocol === "https:", sameSite: "lax", maxAge: 600, path: "/api/google" });
  return res;
}
