import { db } from "@/lib/db";
import { toCsv } from "@/lib/csv";
import { employeeWhere } from "@/lib/employee-query";
import { EMPLOYEE_STATUS_LABELS, EMPLOYMENT_TYPE_LABELS } from "@/lib/labels";
import { can, getCurrentUser } from "@/lib/session";
import { formatCpf, formatDate, formatPhone } from "@/lib/validators";

export async function GET(request: Request) {
  const me = await getCurrentUser();
  if (!me || !can(me, "administrativo", "exportar")) return new Response("Sem permissão", { status: 403 });
  const sp = Object.fromEntries(new URL(request.url).searchParams);
  const rows = await db.employee.findMany({ where: employeeWhere(sp), orderBy: { name: "asc" }, include: { department: { select: { name: true } } } });
  const csv = toCsv(
    ["Nome", "CPF", "E-mail", "Telefone", "Cargo", "Departamento", "Vínculo", "Status", "Admissão", "Desligamento"],
    rows.map((e) => [e.name, e.cpf ? formatCpf(e.cpf) : "", e.email, e.phone ? formatPhone(e.phone) : "", e.position, e.department?.name, EMPLOYMENT_TYPE_LABELS[e.employmentType], EMPLOYEE_STATUS_LABELS[e.status], formatDate(e.hiredAt), formatDate(e.terminatedAt)]),
  );
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="funcionarios.csv"' } });
}
