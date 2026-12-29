import type { Metadata } from "next";
import { Conversa } from "@/components/diagnostico/conversa";

const title = "Diagnóstico de perfil";
const description = "Em 2 minutos, descubra o que mais trava o seu perfil no Instagram e por onde começar a arrumar.";
export const metadata: Metadata = { title: { absolute: title }, description, openGraph: { title, description, locale: "pt_BR", type: "website" } };

// Página pública (link da bio), sem a marca da REC a pedido do Wellington: não usa nada do sistema além de gravar a resposta no fim.
export default function DiagnosticoPage() {
  return <Conversa />;
}
