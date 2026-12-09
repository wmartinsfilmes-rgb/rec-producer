import { db } from "@/lib/db";
import { clientWhere } from "@/lib/client-query";
import { toCsv } from "@/lib/csv";
import { can, getCurrentUser } from "@/lib/session";
import { formatCep, formatDocument, formatPhone } from "@/lib/validators";

export async function GET(request: Request) {
  const me = await getCurrentUser();
  if (!me || !can(me, "clientes", "exportar")) return new Response("Sem permissão", { status: 403 });
  const sp = Object.fromEntries(new URL(request.url).searchParams);
  const rows = await db.client.findMany({ where: clientWhere(sp), orderBy: { name: "asc" }, include: { owner: { select: { name: true } } } });
  const csv = toCsv(
    ["Tipo", "Nome / Razão social", "Nome fantasia", "CPF/CNPJ", "E-mail", "Telefone", "WhatsApp", "Instagram", "Rua", "Número", "Complemento", "Bairro", "Cidade", "UF", "CEP", "Origem", "Responsável", "Status"],
    rows.map((c) => [
      c.type, c.name, c.tradeName, formatDocument(c.document), c.email, c.phone && formatPhone(c.phone), c.whatsapp && formatPhone(c.whatsapp),
      c.instagram && `@${c.instagram}`, c.street, c.number, c.complement, c.district, c.city, c.state, formatCep(c.zipCode), c.source, c.owner?.name, c.active ? "Ativo" : "Inativo",
    ]),
  );
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="clientes.csv"' } });
}
