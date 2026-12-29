import type { Metadata, Viewport } from "next";
import { Host_Grotesk } from "next/font/google";
import { Conversa } from "@/components/diagnostico/conversa";

const fonte = Host_Grotesk({ subsets: ["latin"] });
export const viewport: Viewport = { themeColor: "#0270a9" };
const title = "Diagnóstico de perfil";
const description = "Em 2 minutos, descubra o que mais trava o seu perfil no Instagram e por onde começar a arrumar.";
export const metadata: Metadata = { title: { absolute: title }, description, openGraph: { title, description, locale: "pt_BR", type: "website" } };

// Página pública (link da bio), sem a marca da REC a pedido do Wellington: não usa nada do sistema além de gravar a resposta no fim.
export default function DiagnosticoPage() {
  return <div className={fonte.className}><Conversa /></div>;
}
