import { NextResponse, type NextRequest } from "next/server";
import { audit } from "@/lib/audit";
import { exchangeGoogleCode, saveGoogleConnection, syncGoogle } from "@/lib/google-calendar";
import { can, getCurrentUser } from "@/lib/session";

export async function GET(req: NextRequest) {
  const back = (q: string) => {
    const r = NextResponse.redirect(new URL(`/agenda?${q}`, req.url));
    r.cookies.delete({ name: "g_state", path: "/api/google" });
    return r;
  };
  const me = await getCurrentUser();
  if (!me || !can(me, "agenda", "editar")) return NextResponse.redirect(new URL("/sem-permissao", req.url));
  const sp = req.nextUrl.searchParams;
  if (sp.get("error")) return back("google=cancelado");
  const code = sp.get("code");
  const state = sp.get("state");
  if (!code || !state || state !== req.cookies.get("g_state")?.value) return back("google=estado");
  try {
    const { refreshToken, email } = await exchangeGoogleCode(code);
    const conn = await saveGoogleConnection({ email, refreshToken, connectedById: me.id });
    await audit({ userId: me.id, action: "update", entity: "Google Agenda", entityId: conn.id, summary: `Conectou o Google Agenda (${email})` });
    await syncGoogle({ force: true });
    return back("google=conectado");
  } catch (e) {
    const msg = e instanceof Error && /permissão da Agenda/.test(e.message) ? "permissao" : "troca";
    return back(`google=${msg}`);
  }
}
