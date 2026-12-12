import { NextResponse, type NextRequest } from "next/server";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { encryptToken, exchangeCode, fetchProfile, sharedAccountId, syncInstagram } from "@/lib/instagram";
import { perfilSelecionado } from "@/lib/instagram-perfis";
import { can, getCurrentUser } from "@/lib/session";

export async function GET(req: NextRequest) {
  const { clientId, name } = await perfilSelecionado(req.cookies.get("ig_perfil")?.value);
  const back = (q: string) => {
    const r = NextResponse.redirect(new URL(`/marketing/instagram?${q}${clientId ? `&perfil=${clientId}` : ""}`, req.url));
    r.cookies.delete({ name: "ig_state", path: "/api/instagram" });
    r.cookies.delete({ name: "ig_perfil", path: "/api/instagram" });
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
    const p = await fetchProfile(token, await sharedAccountId(token));
    const acc = await db.$transaction(async (tx) => {
      // cada perfil (produtora ou cliente) tem uma conta: a anterior dele é trocada pela nova
      await tx.instagramAccount.deleteMany({ where: { clientId, igUserId: { not: p.user_id } } });
      return tx.instagramAccount.upsert({
        where: { igUserId: p.user_id },
        create: { igUserId: p.user_id, clientId, username: p.username, tokenEnc: encryptToken(token), tokenExpiresAt: expiresAt, connectedById: me.id },
        update: { clientId, username: p.username, tokenEnc: encryptToken(token), tokenExpiresAt: expiresAt, connectedById: me.id },
      });
    });
    await audit({ userId: me.id, action: "update", entity: "Instagram", entityId: acc.id, summary: `Conectou o Instagram @${p.username} (${name})` });
    await syncInstagram(acc.id).catch(() => undefined);
    return back("conectado=1");
  } catch {
    return back("erro=troca");
  }
}
