import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { anotacaoSchema } from "@/lib/anotacoes";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { zodErrors } from "@/lib/form";
import { can, getCurrentUser } from "@/lib/session";

const corpoSchema = z.object({ id: z.string().min(1).max(60), nova: z.boolean(), dados: z.unknown() });

/**
 * Salva uma anotação. É uma rota comum, e não uma Server Action, por dois motivos: o endereço não muda
 * quando o sistema é publicado (uma aba aberta antes continua salvando) e o pedido não redesenha a página.
 * Em anotação nova o id vem da tela: tentar de novo depois de uma falha nunca cria duas iguais.
 */
export async function POST(req: NextRequest) {
  // Só aceita JSON: formulários de outros sites não conseguem mandar esse tipo sem autorização do navegador.
  if (!req.headers.get("content-type")?.startsWith("application/json")) return NextResponse.json({ message: "Pedido inválido." }, { status: 415 });
  const corpo = corpoSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return NextResponse.json({ message: "Pedido inválido." }, { status: 400 });
  const { id, nova } = corpo.data;

  const me = await getCurrentUser();
  if (!me) return NextResponse.json({ message: "Sua sessão terminou. Entre no sistema em outra aba e salve de novo aqui." }, { status: 401 });
  if (!can(me, "marketing", nova ? "criar" : "editar")) return NextResponse.json({ message: "Você não tem permissão para esta ação." }, { status: 403 });
  const parsed = anotacaoSchema.safeParse(corpo.data.dados);
  if (!parsed.success) return NextResponse.json({ errors: zodErrors(parsed.error) }, { status: 400 });

  const antes = await db.anotacao.findUnique({ where: { id }, select: { titulo: true, curso: true, texto: true, createdById: true, deletedAt: true } });
  // "Nova" que já existe só pode ser a repetição do próprio pedido de quem criou.
  if (nova ? antes && (antes.createdById !== me.id || antes.deletedAt) : !antes || antes.deletedAt) {
    return NextResponse.json({ message: "Anotação não encontrada. Atualize a página." }, { status: 404 });
  }
  await db.$transaction(async (tx) => {
    const a = antes
      ? await tx.anotacao.update({ where: { id }, data: parsed.data })
      : await tx.anotacao.create({ data: { id, ...parsed.data, createdById: me.id } });
    await audit({
      userId: me.id,
      action: antes ? "update" : "create",
      entity: "Anotacao",
      entityId: id,
      summary: `${antes ? "Editou" : "Criou"} a anotação "${a.titulo}"`,
      before: antes ? { titulo: antes.titulo, curso: antes.curso, texto: antes.texto } : undefined,
      after: parsed.data,
    }, tx);
  });
  return NextResponse.json({ ok: true });
}
