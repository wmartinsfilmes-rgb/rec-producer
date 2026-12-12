import { LegalPage } from "@/components/legal/legal-page";

export const metadata = { title: "Termos de Uso" };

export default function TermosPage() {
  return (
    <LegalPage title="Termos de Uso">
      <p>Este sistema é uma ferramenta interna da produtora REC Producer. Só pode ser usado por pessoas convidadas pela produtora, com login e senha pessoais.</p>
      <p>Cada usuário é responsável pelas informações que cadastra e deve manter sua senha em sigilo. A produtora pode desativar acessos a qualquer momento.</p>
      <p>As integrações com serviços externos (como o Google Agenda) só são ativadas por um administrador e podem ser desligadas a qualquer momento na própria tela do sistema. O tratamento dos dados segue a <a className="text-brand-600 underline" href="/privacidade">Política de Privacidade</a>.</p>
    </LegalPage>
  );
}
