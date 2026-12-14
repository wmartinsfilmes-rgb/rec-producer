import { Clapperboard } from "lucide-react";
import { requirePermission } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { ModelarForm } from "@/components/marketing/modelar-form";
import { MetodoTabs } from "../tabs";

export const metadata = { title: "Modelar · Método REC" };

/** Aba "Modelar": cola o link de um vídeo do Instagram e o Novo roteiro abre já modelado (mesmo do botão do Radar). */
export default async function ModelarPage() {
  await requirePermission("marketing", "criar");
  return (
    <>
      <PageHeader eyebrow="Marketing" title="Método REC" description="Cole o link ou a narração de um vídeo que chamou sua atenção e a IA modela o roteiro." />
      <MetodoTabs active="modelar" />
      <Card className="mx-auto max-w-2xl p-6">
        <h2 className="mb-1 flex items-center gap-2 text-lg font-medium"><Clapperboard className="size-5 text-accent-500" />Modelar um vídeo</h2>
        <p className="mb-5 text-sm text-zinc-600 dark:text-zinc-400">
          O sistema transcreve a fala do vídeo (ou usa a narração que você colar) e abre um roteiro novo já preenchido com a mesma fala reescrita, nos mesmos passos e na mesma ordem, para não ficar igual. Depois é só escolher o perfil e gerar.
        </p>
        <ModelarForm />
      </Card>
    </>
  );
}
