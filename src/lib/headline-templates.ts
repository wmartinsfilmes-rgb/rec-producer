// Templates de headline do caderno do Wellington (Método REC), transcritos em 11/12/2026.
// São inspiração de FORMA para ganchos e títulos: a IA adapta ao tema, não copia os exemplos.
// O template 15 está em branco no caderno.

export type HeadlineTemplate = { n: number; template: string; comoUsar?: string; exemplos: string[] };

export const HEADLINE_TEMPLATES: HeadlineTemplate[] = [
  { n: 1, template: "Faça algo ultra específico.", comoUsar: "Dê uma ordem de comportamento para a sua audiência, e que seja específica. Recomende: fale firme e seja específico.", exemplos: ["Vídeo de relacionamento: \"Beije seu marido de língua todos os dias\" e explique."] },
  { n: 2, template: "Coisas que eu não faço mais por conta de...", comoUsar: "Sempre no final, uma fonte de autoridade. Variação: coisas que você fazia e deixou de fazer depois que (fonte de autoridade).", exemplos: ["Coisas que nunca mais fiz pela manhã depois de estudar neurociência.", "Creme que eu não passo no rosto como dermatologista."] },
  { n: 3, template: "Coisas que parecem normais, ou que você acha normais, e a consequência delas.", exemplos: ["Alimentos que parecem saudáveis mas que travam seu intestino.", "Hábitos que parecem saudáveis mas que estão adoecendo suas emoções."] },
  { n: 4, template: "Esse é o maior motivo de isso acontecer!", comoUsar: "Pegue uma situação que o seu público conhece ou vive e diga que esse é o \"maior motivo\". Ou use uma dor ou uma informação extremamente nova na sua área.", exemplos: ["Esse é o maior motivo do brasileiro não querer sair dos EUA.", "Esse é o maior motivo da mulher na menopausa não emagrecer."] },
  { n: 5, template: "Crença popular que você quer invalidar ou confrontar.", exemplos: ["Nutricionista confrontando uma crença popular da área."] },
  { n: 6, template: "O inimigo colocou a mão em tal coisa, e a coisa mudou.", exemplos: ["Fulano colocou a mão na Lacoste e a Lacoste mudou."] },
  { n: 7, template: "O inimigo do meu público adora (ou odeia) quando você faz isso ou aquilo.", exemplos: ["A indústria farmacêutica odeia quando o idoso toma esse suplemento antes de dormir."] },
  { n: 8, template: "Eu demorei \"tantos anos\" para aprender isso sobre esse assunto, e vou te explicar em 60 segundos.", exemplos: [] },
  { n: 9, template: "Toda pessoa que tem essa característica ultra específica precisa saber disso.", comoUsar: "Pegue uma característica do seu público e diga que ele precisa saber disso antes que o ano acabe, ou antes que algo ruim aconteça.", exemplos: ["Todo homem cristão precisa saber disso antes de casar.", "Todo pai de menino precisa saber disso antes de..."] },
  { n: 10, template: "Coisas que são uma verdadeira \"autoridade ou objeto de desejo\" em tal \"situação ou área\".", comoUsar: "Pegue algo que é uma fonte de autoridade ou de desejo da sua área.", exemplos: ["3 filmes que são uma faculdade de oratória."] },
  { n: 11, template: "Na próxima vez que você for fazer isso, ou estiver em determinada situação, faça isso.", comoUsar: "Anote as situações que o seu público costuma passar e traga um comportamento que ele não deve ter.", exemplos: ["Na próxima vez que conversar com alguém, não olhe para os olhos da pessoa."] },
  { n: 12, template: "Coisas que transformam X em Y.", exemplos: ["3 suplementos que vão transformar suas noites mal dormidas no sono mais profundo que você já teve."] },
  { n: 13, template: "X tem essa característica, Y tem essas.", comoUsar: "Faça uma comparação de fatos curiosos.", exemplos: ["Neurologista: o cérebro de quem come açúcar x o cérebro de quem não come açúcar."] },
  { n: 14, template: "O que fazer quando...", exemplos: ["O que fazer quando te interrompem toda hora.", "O que fazer quando você está 3 dias sem ir ao banheiro."] },
  { n: 16, template: "O item mais subestimado tem esses benefícios incríveis.", exemplos: ["O alimento mais subestimado do Brasil é uma bomba de colágeno natural."] },
  { n: 17, template: "Fazer isso gera essas consequências!", exemplos: ["Reclamar destrói sua vida de 3 formas diferentes.", "Tomar creatina muda seu cérebro de 3 formas diferentes.", "Ficar 3 dias sem escovar os dentes danifica sua boca de 3 formas diferentes."] },
  { n: 18, template: "Situações em que você tem permissão para quebrar regras.", exemplos: ["3 situações em que você tem permissão para quebrar sua dieta."] },
  { n: 19, template: "Enquanto pessoas com essa característica fazem X, Y e Z, é isso que pessoas com aquela característica fazem.", comoUsar: "Pegue uma característica do seu público.", exemplos: ["Enquanto o filho do pobre joga Roblox, assiste Patrulha Canina e passa horas no TikTok, é isso que os filhos dos ricos estão fazendo.", "Enquanto mulheres com a pele caída passam cremes caros e fazem os procedimentos X, Y e Z, é isso que mulheres com a pele firme fazem."] },
  { n: 20, template: "Você tem essas características, e isso é obrigatório.", exemplos: ["Passou dos 30 anos, creatina virou obrigatório."] },
  { n: 21, template: "O que acontece quando você faz uma ação ultra específica.", comoUsar: "Entenda o comportamento do seu público.", exemplos: ["O que realmente acontece com seu cérebro quando você toma creatina."] },
  { n: 22, template: "Sinais de que você é uma pessoa com determinada característica.", exemplos: ["Sinais de que você é uma pessoa muito inteligente."] },
  { n: 23, template: "É assim que essa situação dolorosa está acontecendo, sem ninguém perceber.", exemplos: ["É assim que o cérebro das crianças e dos bebês está ficando secretamente dopado.", "É assim que os jovens estão perdendo a visão antes dos 20 anos."] },
  { n: 24, template: "Antes que isso...", exemplos: ["Antes que sua filha arrume um namorado, ensine a ela essas 3 estratégias (para ela saber se está diante de um narcisista).", "Antes de comprar sua viagem, veja se esses 3 requisitos estão...", "Antes do seu próximo café da manhã, inclua... por esses 3 motivos.", "Antes de postar seu reels, faça essas 3 coisas que vou te ensinar aqui."] },
  { n: 25, template: "X coisas que trazem esses benefícios ou malefícios.", exemplos: ["3 desenhos que passavam na TV Globinho que moldavam positivamente o cérebro do seu filho, se ele tiver até 8 anos.", "3 suplementos que melhoram sua memória."] },
  { n: 26, template: "Esse assunto não aconteceu por conta do que você acredita, e sim por outro motivo.", exemplos: ["O Trump não bloqueou a emissão dos vistos porque ele odeia imigrantes. Na verdade, é por um motivo muito mais sério, e poucas pessoas estão preparadas para essa conversa."] },
  { n: 27, template: "Essa situação dolorosa acontece porque você faz isso!", exemplos: [] },
  { n: 28, template: "Isso não é o que você pensa.", exemplos: ["Isso não é lixo, isso não é lixo (e mostra na tela)."] },
  { n: 29, template: "O melhor ou o pior para essa situação não é X, não é Y e não é Z.", exemplos: ["O alimento mais inflamatório do mundo não é o açúcar, não é o leite e não é o tal! É um alimento que está na casa de milhões de brasileiros que ainda não perceberam."] },
  { n: 30, template: "Erros que você comete ao fazer \"algo que seu público faz\", e como evitá-los.", exemplos: ["5 erros ao comprar sua viagem do ano que você não percebeu."] },
];

/** Texto dos templates para o prompt da IA. */
export function headlineTemplatesPrompt() {
  const lines = HEADLINE_TEMPLATES.map((t) => {
    const parts = [`${t.n}. ${t.template}`];
    if (t.comoUsar) parts.push(`   Como usar: ${t.comoUsar}`);
    for (const e of t.exemplos) parts.push(`   Ex.: ${e}`);
    return parts.join("\n");
  });
  return `Templates de headline do Método REC (escolha o que melhor serve ao tema e adapte; os exemplos são de outros nichos, só para mostrar a forma; não copie as frases e não use fatos, números ou afirmações deles):\n${lines.join("\n")}`;
}
