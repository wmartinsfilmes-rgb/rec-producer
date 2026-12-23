import { perfisDoPost } from "@/lib/marketing-options";
import { requirePermission } from "@/lib/session";
import { Card, PageHeader } from "@/components/ui";
import { PostForm } from "@/components/marketing/forms";

export const metadata = { title: "Novo post" };

export default async function NewPostPage({ searchParams }: { searchParams: Promise<{ data?: string; voltar?: string; cliente?: string }> }) {
  await requirePermission("marketing", "criar");
  const sp = await searchParams;
  const day = sp.data && /^\d{4}-\d{2}-\d{2}$/.test(sp.data) ? sp.data : "";
  const clients = await perfisDoPost();
  // Vem do calendário com o perfil escolhido; sem escolha, o primeiro perfil do Zernio.
  const clientId = clients.find((c) => c.id === (sp.cliente ?? ""))?.id ?? clients[0]?.id ?? "";
  const back = sp.voltar?.startsWith("/marketing") ? sp.voltar : "/marketing/instagram";
  return (
    <>
      <PageHeader eyebrow="Marketing · Instagram" title="Novo post" description="Planeje o conteúdo: da ideia até a publicação." />
      <Card className="p-5 lg:p-6">
        <PostForm
          back={back}
          clients={clients}
          values={{ title: "", format: "REELS", status: day ? "AGENDADO" : "IDEIA", scheduledAt: day ? `${day}T18:00` : "", caption: "", recordingText: "", clientId, link: "", likes: "", comments: "", reach: "", notes: "" }}
        />
      </Card>
    </>
  );
}
