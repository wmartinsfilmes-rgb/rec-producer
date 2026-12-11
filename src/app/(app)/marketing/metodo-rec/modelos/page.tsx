import Link from "next/link";
import { db } from "@/lib/db";
import { HEADLINE_TEMPLATES } from "@/lib/headline-templates";
import { countWords } from "@/lib/roteiro";
import { can, requirePermission } from "@/lib/session";
import { formatDateTime } from "@/lib/utils";
import { Card, PageHeader } from "@/components/ui";
import { ModeloForm } from "@/components/marketing/modelo-form";
import { MetodoTabs } from "../tabs";

export const metadata = { title: "Modelos · Método REC" };
const nf = new Intl.NumberFormat("pt-BR");

export default async function ModelosPage() {
  const me = await requirePermission("marketing", "ver");
  const modelos = await db.roteiroModelo.findMany({ where: { deletedAt: null }, orderBy: { updatedAt: "desc" } });
  return (
    <>
      <PageHeader eyebrow="Marketing" title="Método REC" description="Roteiros-modelo que a IA usa como exemplo de estilo e ritmo." />
      <MetodoTabs active="modelos" />
      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <Card className="self-start">
          <h2 className="border-b border-zinc-200 px-5 py-3 font-medium dark:border-zinc-800">Modelos guardados</h2>
          {modelos.length ? (
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {modelos.map((m) => (
                <li key={m.id}>
                  <Link href={`/marketing/metodo-rec/modelos/${m.id}`} className="block px-5 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-900">
                    <p className="font-medium">{m.name}</p>
                    <p className="text-sm text-zinc-500">{nf.format(countWords(m.content))} palavras · atualizado em {formatDateTime(m.updatedAt)}</p>
                    {m.notes && <p className="text-sm text-zinc-600 dark:text-zinc-400">{m.notes}</p>}
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="p-5 text-sm text-zinc-500">Nenhum modelo ainda. Cole ao lado um roteiro que funcionou bem.</p>}
        </Card>
        {can(me, "marketing", "criar") && (
          <Card className="p-5">
            <h2 className="mb-4 font-medium">Novo modelo</h2>
            <ModeloForm />
          </Card>
        )}
      </div>
      <Card className="mt-6" data-testid="templates-headline">
        <div className="border-b border-zinc-200 px-5 py-3 dark:border-zinc-800">
          <h2 className="font-medium">Templates de headline ({HEADLINE_TEMPLATES.length})</h2>
          <p className="text-sm text-zinc-500">Do seu caderno. A IA usa como inspiração nos ganchos (quando a estrutura Ganchos virais está marcada) e no Inspirar do título.</p>
        </div>
        <ol className="grid gap-x-8 gap-y-4 p-5 text-sm md:grid-cols-2">
          {HEADLINE_TEMPLATES.map((t) => (
            <li key={t.n}>
              <p className="font-medium"><span className="mr-1 font-mono text-xs text-zinc-500">{String(t.n).padStart(2, "0")}</span>{t.template}</p>
              {t.comoUsar && <p className="text-zinc-600 dark:text-zinc-400">{t.comoUsar}</p>}
              {t.exemplos.map((e, i) => <p key={i} className="text-zinc-500">Ex.: {e}</p>)}
            </li>
          ))}
        </ol>
      </Card>
    </>
  );
}
