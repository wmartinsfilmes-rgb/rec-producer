import { db } from "@/lib/db";
import { can, requirePermission } from "@/lib/session";
import { formatDateTime } from "@/lib/utils";
import { PageHeader } from "@/components/ui";
import { Anotacoes } from "@/components/marketing/anotacoes";
import { AnotacoesTabs } from "./tabs";

export const metadata = { title: "Anotações" };

export default async function AnotacoesPage() {
  const me = await requirePermission("marketing", "ver");
  const lista = await db.anotacao.findMany({
    where: { deletedAt: null },
    orderBy: { createdAt: "desc" },
    select: { id: true, titulo: true, curso: true, texto: true, aplicadaEm: true, createdAt: true },
  });
  return (
    <>
      <PageHeader eyebrow="Marketing" title="Anotações" description="O que você aprendeu nos cursos e quer aplicar." />
      <AnotacoesTabs active="anotacoes" />
      <Anotacoes
        lista={lista.map((a) => ({ id: a.id, titulo: a.titulo, curso: a.curso, texto: a.texto, aplicada: !!a.aplicadaEm, quando: formatDateTime(a.createdAt) }))}
        pode={{ criar: can(me, "marketing", "criar"), editar: can(me, "marketing", "editar"), excluir: can(me, "marketing", "excluir") }}
      />
    </>
  );
}
