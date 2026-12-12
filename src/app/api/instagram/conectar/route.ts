import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { authorizeUrl, instagramConfigured } from "@/lib/instagram";
import { can, getCurrentUser } from "@/lib/session";

export async function GET(req: NextRequest) {
  const me = await getCurrentUser();
  if (!me || !can(me, "marketing", "editar")) return NextResponse.redirect(new URL("/sem-permissao", req.url));
  if (!instagramConfigured()) return NextResponse.redirect(new URL("/marketing/instagram?erro=config", req.url));
  const state = randomBytes(16).toString("hex");
  const res = NextResponse.redirect(authorizeUrl(state));
  res.cookies.set("ig_state", state, { httpOnly: true, secure: req.nextUrl.protocol === "https:", sameSite: "lax", maxAge: 600, path: "/api/instagram" });
  return res;
}
