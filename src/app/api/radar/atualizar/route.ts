import { NextResponse, type NextRequest } from "next/server";
import { buscarTema, temasParaBuscar } from "@/lib/radar-busca";
import { radarCronToken } from "@/lib/radar-cron";

// Chamado só pelo cron do Cloudflare (cloudflare/worker.ts), um pedido por tema para cada um ter seu tempo.
// Sem ?fonte= devolve os temas que já passaram do intervalo.
export async function GET(req: NextRequest) {
  const secret = process.env.BETTER_AUTH_SECRET;
  const token = req.headers.get("x-radar-cron");
  if (!secret || !token || token !== (await radarCronToken(secret))) return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  const fonte = req.nextUrl.searchParams.get("fonte");
  if (!fonte) return NextResponse.json({ temas: await temasParaBuscar() });
  return NextResponse.json(await buscarTema(fonte));
}
