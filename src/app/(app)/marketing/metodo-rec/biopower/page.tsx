import Link from "next/link";
import { db } from "@/lib/db";
import { avaliar } from "@/lib/biopower";
import { iaConfigured } from "@/lib/ia";
import { discoveryConfigured } from "@/lib/instagram-discovery";
import { contaSelecionada, perfisInstagram } from "@/lib/instagram-perfis";
import { can, requirePermission } from "@/lib/session";
import { formatDateTime } from "@/lib/utils";
import { Card, PageHeader } from "@/components/ui";
import { PerfilPicker } from "@/components/marketing/perfil-picker";
import { AnalisarPerfil, BioPowerEditor, BiosSalvas } from "@/components/marketing/biopower";
import { MetodoTabs } from "../tabs";

export const metadata = { title: "BioPower · Método REC" };

/** Aba "BioPower": avalia a bio atual do Instagram do perfil e monta uma nova na fórmula de 3 linhas. */
export default async function BioPowerPage({ searchParams }: { searchParams: Promise<{ perfil?: string }> }) {
  const me = await requirePermission("marketing", "ver");
  const sp = await searchParams;
  const [perfis, sel] = await Promise.all([perfisInstagram(), contaSelecionada(sp.perfil)]);
  const header = <PageHeader eyebrow="Marketing" title="Método REC" description="Bio do Instagram que vira seguidor e clique no link: quem é, prova e chamada." />;

  if (!sel) {
    return (
      <>
        {header}
        <MetodoTabs active="biopower" />
        <Card className="p-5 text-sm text-zinc-600">
          Nenhum perfil do Instagram cadastrado ainda. Cadastre em <Link href="/marketing/instagram/perfis" className="text-brand-700 hover:underline">Marketing › Instagram › Perfis do Instagram</Link> e volte aqui.
        </Card>
        <div className="mt-6"><AnalisarPerfil podeBuscar={discoveryConfigured()} /></div>
      </>
    );
  }

  const [conta, bios] = await Promise.all([
    db.instagramAccount.findUniqueOrThrow({ where: { id: sel.id }, select: { name: true, biography: true, website: true, client: { select: { perfilConteudo: { select: { niche: true } } } } } }),
    db.bioInstagram.findMany({ where: { accountId: sel.id, deletedAt: null }, orderBy: { createdAt: "desc" }, take: 50 }),
  ]);
  const nicho = conta.client?.perfilConteudo?.niche ?? null;

  return (
    <>
      {header}
      <MetodoTabs active="biopower" />
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <PerfilPicker options={perfis} value={sel.id} path="/marketing/metodo-rec/biopower" />
        {!nicho && sel.clientId && can(me, "marketing", "criar") && (
          <p className="text-sm text-zinc-500">Dica: cadastre o nicho deste cliente na aba <Link href="/marketing/metodo-rec/perfis/novo" className="text-brand-700 hover:underline">Perfis</Link> para a avaliação e a IA ficarem mais certeiras.</p>
        )}
      </div>
      <AnalisarPerfil podeBuscar={discoveryConfigured()} />
      <BioPowerEditor
        key={sel.id}
        accountId={sel.id}
        username={sel.username}
        nicho={nicho}
        atual={{ nome: conta.name ?? "", bio: conta.biography ?? "", link: conta.website ?? "" }}
        podePuxar={discoveryConfigured() && can(me, "marketing", "editar")}
        podeGerar={iaConfigured() && can(me, "marketing", "criar")}
        podeSalvar={can(me, "marketing", "criar")}
      />
      <BiosSalvas
        podeExcluir={can(me, "marketing", "excluir")}
        bios={bios.map((b) => ({ id: b.id, nome: b.nome, bio: b.bio, link: b.link, nota: avaliar({ nome: b.nome, bio: b.bio, link: b.link, username: sel.username, palavraChave: nicho }).nota, quando: formatDateTime(b.createdAt) }))}
      />
    </>
  );
}
