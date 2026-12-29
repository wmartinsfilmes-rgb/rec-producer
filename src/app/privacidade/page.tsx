import { LegalPage } from "@/components/legal/legal-page";

export const metadata = { title: "Política de Privacidade" };

export default function PrivacidadePage() {
  return (
    <LegalPage title="Política de Privacidade">
      <p>Este sistema é de uso interno da produtora REC Producer, para organizar clientes, financeiro, produção e agenda. O acesso é só por usuários convidados pela produtora.</p>
      <h2>Google Agenda</h2>
      <p>Quando um administrador conecta uma conta Google, o sistema lê e grava eventos do Google Agenda dessa conta para manter a agenda da produtora igual nos dois lados: compromissos criados no sistema são enviados ao Google Agenda, e eventos do Google Agenda aparecem no sistema. O sistema usa somente o e-mail da conta (para mostrar qual está conectada) e os dados dos eventos (título, data, horário, local e descrição).</p>
      <p>O uso de informações recebidas das APIs do Google segue a <a className="text-brand-600 underline" href="https://developers.google.com/terms/api-services-user-data-policy">Política de Dados do Usuário dos Serviços de API do Google</a>, incluindo os requisitos de Uso Limitado. Os dados não são vendidos, não são compartilhados com terceiros e não são usados para publicidade nem para treinar modelos de IA.</p>
      <h2>Diagnóstico de perfil</h2>
      <p>Na página pública de diagnóstico, guardamos o que você informa (nome, WhatsApp, e-mail, @ do Instagram e respostas), mesmo que você pare no meio, os dados públicos do perfil informado (nome, bio, números e últimos reels) e de qual link você veio. Usamos esses dados para montar o resultado e para a REC Producer falar com você sobre ele. A leitura do perfil e a análise passam por serviços contratados (Zernio, que consulta o Instagram, e a inteligência artificial da Cloudflare). Não vendemos seus dados. Para corrigir ou apagar seus dados, fale com a REC Producer.</p>
      <h2>Armazenamento e segurança</h2>
      <p>Os dados ficam no banco de dados do sistema, com acesso protegido por senha. A chave de acesso ao Google fica guardada cifrada.</p>
      <h2>Como desconectar</h2>
      <p>Na tela Agenda, o botão Desconectar remove o acesso do sistema à conta Google. Também é possível remover o acesso em myaccount.google.com, em Segurança &gt; Apps de terceiros.</p>
      <h2>Contato</h2>
      <p>Dúvidas sobre privacidade: fale com a REC Producer pelo site www.recproducer.com.br.</p>
    </LegalPage>
  );
}
