import { NextResponse, type NextRequest } from "next/server";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { encryptToken, exchangeCode, fetchProfile, syncInstagram } from "@/lib/instagram";
import { can, getCurrentUser } from "@/lib/session";

export async function GET(req: NextRequest) {
  const back = (q: string) => {
    const r = NextResponse.redirect(new URL(`/marketing/instagram?${q}`, req.url));
    r.cookies.delete({ name: "ig_state", path: "/api/instagram" });
    return r;
  };
  const me = await getCurrentUser();
  if (!me || !can(me, "marketing", "editar")) return NextResponse.redirect(new URL("/sem-permissao", req.url));
  const sp = req.nextUrl.searchParams;
  if (sp.get("error")) return back("erro=cancelado");
  const code = sp.get("code");
  const state = sp.get("state");
  if (!code || !state || state !== req.cookies.get("ig_state")?.value) return back("erro=estado");
  try {
    const { token, expiresAt } = await exchangeCode(code.replace(/#_$/, ""));
    const p = await fetchProfile(token);
    const acc = await db.instagramAccount.upsert({
      where: { igUserId: p.user_id },
      create: { igUserId: p.user_id, username: p.username, tokenEnc: encryptToken(token), tokenExpiresAt: expiresAt, connectedById: me.id },
      update: { username: p.username, tokenEnc: encryptToken(token), tokenExpiresAt: expiresAt, connectedById: me.id },
    });
    // só uma conta conectada por vez
    await db.instagramAccount.deleteMany({ where: { id: { not: acc.id } } });
    await audit({ userId: me.id, action: "update", entity: "Instagram", entityId: acc.id, summary: `Conectou o Instagram @${p.username}` });
    await syncInstagram(acc.id).catch(() => undefined);
    return back("conectado=1");
  } catch {
    return back("erro=troca");
  }
}
