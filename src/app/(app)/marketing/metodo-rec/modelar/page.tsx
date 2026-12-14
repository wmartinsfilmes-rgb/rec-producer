import { Clapperboard } from "lucide-react";
import { requirePermission } from "@/lib/session";
import { Button, Card, Field, Input, PageHeader } from "@/components/ui";
import { MetodoTabs } from "../tabs";

export const metadata = { title: "Modelar · Método REC" };

/** Aba "Modelar": cola o link de um vídeo do Instagram e o Novo roteiro abre já modelado (mesmo do botão do Radar). */
export default async function ModelarPage() {
  await requirePermission("marketing", "criar");
  return (
    <>
      <PageHeader eyebrow="Marketing" title="Método REC" description="Cole o link de um vídeo que chamou sua atenção e a IA modela o roteiro." />
      <MetodoTabs active="modelar" />
      <Card className="mx-auto max-w-2xl p-6">
        <h2 className="mb-1 flex items-center gap-2 text-lg font-medium"><Clapperboard className="size-5 text-accent-500" />Modelar um vídeo</h2>
        <p className="mb-5 text-sm text-zinc-600 dark:text-zinc-400">
          O sistema transcreve a fala do vídeo e abre um roteiro novo já preenchido com o mesmo tema, o mesmo gancho e a mesma estrutura de retenção, adaptado para não ficar igual. Depois é só escolher o perfil e gerar.
        </p>
        <form action="/marketing/metodo-rec/roteiros/novo" method="get" className="space-y-4">
          <Field label="Link do vídeo do Instagram" htmlFor="mod-link">
            <Input id="mod-link" name="link" type="url" required maxLength={500} placeholder="https://www.instagram.com/reel/..." autoComplete="off" />
          </Field>
          <Field label="Perfil do vídeo (só se o link não mostrar o @)" htmlFor="mod-de">
            <Input id="mod-de" name="de" maxLength={60} placeholder="@perfil" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
          </Field>
          <p className="-mt-2 text-xs text-zinc-500">O Instagram só libera vídeos recentes de perfis públicos comerciais ou de criador. Se não der para transcrever, o roteiro abre com o link e você cola a fala.</p>
          <Button type="submit">Modelar</Button>
        </form>
      </Card>
    </>
  );
}
