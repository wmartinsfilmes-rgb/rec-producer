/**
 * BioPower (Método REC): monta e avalia a bio do Instagram de um perfil.
 *
 * Regras tiradas do guia "Instagram Bio Ideas That Convert (2026)" (Creator Lane, jul/2026):
 * - Fórmula de 3 linhas: (1) identidade = o que faz e para quem, com a palavra-chave do nicho escrita;
 *   (2) prova ou diferencial = credencial, número real, diferencial ou posição; (3) chamada = UMA ação apontando para o link.
 * - Campo Nome (64 caracteres) pesa mais na busca do Instagram que a bio: usar "Nome · palavra-chave".
 *   A busca olha o nome primeiro, depois o texto da bio, depois o @.
 * - Bio: 150 caracteres contando espaços, emojis e quebras de linha.
 * - No máximo 1 emoji por linha, no começo, como marcador.
 * - Sem hashtags e sem @ de outras contas (levam a visita embora); @ só de uma segunda conta própria.
 * - Cortar frase motivacional, cidade (a não ser negócio local), "DM para parcerias" e frases vagas.
 * - O link precisa existir: a bio ganha o clique, a página do link converte.
 */

export const NOME_MAX = 64;
export const BIO_MAX = 150;

export const LINHAS = [
  { key: "identidade", label: "Linha 1 · Quem é e para quem", dica: "O que o perfil faz e para quem, com a palavra do nicho escrita (é ela que faz o perfil aparecer na busca)." },
  { key: "prova", label: "Linha 2 · Prova ou diferencial", dica: "Algo que separa dos parecidos: credencial, número real, diferencial ou posição. Só o que for verdade." },
  { key: "chamada", label: "Linha 3 · Chamada para o link", dica: "Uma única ação apontando para o link: agendar, baixar, pedir, ver o cardápio..." },
] as const;

/** Conta caracteres como o Instagram: emoji conta como 1 símbolo (não 2 pedaços de UTF-16). */
export function contar(texto: string) {
  return Array.from(texto).length;
}

export function montarBio(linhas: string[]) {
  return linhas.map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");
}

const EMOJI = /\p{Extended_Pictographic}/gu;
export const contarEmojis = (t: string) => (t.match(EMOJI) ?? []).length;

const VERBOS_CHAMADA = [
  "agende", "agendar", "baixe", "baixar", "chame", "chamar", "clique", "clicar", "toque", "tocar", "acesse", "acessar", "peça", "pedir", "faça", "fazer",
  "garanta", "garantir", "pegue", "pegar", "receba", "receber", "confira", "conferir", "veja", "ver ", "assista", "assistir", "compre", "comprar",
  "reserve", "reservar", "entre", "entrar", "inscreva", "inscrever", "fale", "falar", "marque", "marcar", "solicite", "solicitar", "orçamento",
  "link", "whatsapp", "zap", "cardápio", "grátis", "gratuito", "aqui", "abaixo", "👇", "⬇", "↓", "→", "👉",
];

const VAGAS = [
  "sonhador", "sonhadora", "apaixonado", "apaixonada", "amante de", "amante da", "amante do", "lover", "gratidão", "good vibes", "vibes", "seja feliz", "viva intensamente",
  "acredite", "foco, força", "força e fé", "deus no comando", "a vida é", "só gratidão", "dm para parceria", "dm pra parceria", "dm for collab", "parcerias via dm",
];

const sem = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export type Checagem = { key: string; label: string; ok: boolean; dica: string };

export type Entrada = { nome: string; bio: string; link?: string | null; username?: string; palavraChave?: string | null; /** bio colada sem o nome e o link: esses itens ficam fora da nota */ soTexto?: boolean };

/** Palavras do nicho (do perfil de conteúdo) que valem como palavra-chave: tira as curtinhas e as comuns. */
export function palavrasDoNicho(nicho?: string | null) {
  if (!nicho) return [];
  const comuns = new Set(["para", "pra", "com", "sem", "dos", "das", "de", "da", "do", "e", "em", "a", "o", "os", "as", "um", "uma", "loja", "empresa", "servicos", "servico"]);
  return Array.from(new Set(sem(nicho).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !comuns.has(w))));
}

/** Avaliação BioPower: cada item é uma regra do guia. A nota é a porcentagem de itens cumpridos. */
export function avaliar({ nome, bio, link, username, palavraChave, soTexto }: Entrada): { checagens: Checagem[]; nota: number } {
  const linhas = bio.split("\n").map((l) => l.trim()).filter(Boolean);
  const nomeS = sem(nome);
  const bioS = sem(bio);
  const nicho = palavrasDoNicho(palavraChave);
  const usuario = sem(username ?? "").replace(/[._]/g, "");
  const nomeSemUser = nomeS.replace(/[^a-z0-9]/g, "");
  const nomeTemPalavra = nome.trim().length > 0 && (/[·|•–—-]/.test(nome) || nicho.some((w) => nomeS.includes(w)) || (nome.trim().split(/\s+/).length >= 3 && nomeSemUser !== usuario));
  const ultima = sem(linhas[linhas.length - 1] ?? "");
  const temChamada = linhas.length > 0 && VERBOS_CHAMADA.some((v) => ultima.includes(sem(v)));
  const identidade = sem(linhas[0] ?? "");
  const temParaQuem = /\b(para|pra|p\/)\b/.test(identidade) || nicho.some((w) => identidade.includes(w));
  const outrosArrobas = (bio.match(/@[a-z0-9._]+/gi) ?? []).filter((a) => sem(a.slice(1)).replace(/[._]/g, "") !== usuario);
  const vaga = VAGAS.find((v) => bioS.includes(sem(v)));

  const checagens: Checagem[] = [
    { key: "nome-tamanho", label: `Nome com até ${NOME_MAX} caracteres`, ok: nome.trim().length > 0 && contar(nome) <= NOME_MAX, dica: nome.trim() ? `O nome tem ${contar(nome)} caracteres.` : "Preencha o nome." },
    { key: "nome-palavra", label: "Nome com a palavra do nicho", ok: nomeTemPalavra, dica: "O nome pesa mais na busca que a bio. Use \"Nome · palavra do nicho\" (ex.: Ana · Nutricionista)." },
    { key: "bio-tamanho", label: `Bio com até ${BIO_MAX} caracteres`, ok: bio.trim().length > 0 && contar(bio) <= BIO_MAX, dica: bio.trim() ? `A bio tem ${contar(bio)} caracteres (espaços, emojis e quebras de linha contam).` : "Escreva a bio." },
    { key: "tres-linhas", label: "Três linhas: quem é, prova, chamada", ok: linhas.length >= 3 && linhas.length <= 4, dica: `A bio tem ${linhas.length} ${linhas.length === 1 ? "linha" : "linhas"}. A fórmula usa 3: quem é e para quem, prova, chamada.` },
    { key: "para-quem", label: "Primeira linha diz o que faz e para quem", ok: temParaQuem, dica: "Na linha 1, escreva o nicho e o público (ex.: \"para noivas\", \"pra quem treina em casa\")." },
    { key: "chamada", label: "Termina com uma chamada para o link", ok: temChamada, dica: "Sem chamada a bio é só um cartaz. Feche com uma ação: agende, baixe, peça, veja..." },
    { key: "emojis", label: "No máximo 1 emoji por linha", ok: linhas.every((l) => contarEmojis(l) <= 1), dica: "Use um emoji só, no começo da linha, como marcador. Vários seguidos parecem spam." },
    { key: "hashtags", label: "Sem hashtags", ok: !/#[\p{L}\p{N}_]/u.test(bio), dica: "Hashtag na bio leva a visita para fora do perfil. Tire." },
    { key: "arrobas", label: "Sem @ de outras contas", ok: outrosArrobas.length === 0, dica: outrosArrobas.length ? `Tire ${outrosArrobas.join(", ")} (só vale @ de uma segunda conta do próprio cliente).` : "Ok." },
    { key: "vaga", label: "Sem frase motivacional ou vaga", ok: !vaga, dica: vaga ? `"${vaga}" não diz o que o perfil entrega. Troque por algo concreto.` : "Ok." },
    { key: "link", label: "Tem link", ok: !!link?.trim(), dica: "A bio ganha o clique, mas quem converte é a página do link. Coloque o link (WhatsApp, agenda, site)." },
  ];
  const lista = soTexto ? checagens.filter((c) => !["nome-tamanho", "nome-palavra", "link"].includes(c.key)) : checagens;
  const nota = Math.round((lista.filter((c) => c.ok).length / lista.length) * 100);
  return { checagens: lista, nota };
}

export type OpcaoBio = { nome: string; linhas: string[] };

export type DadosPerfil = {
  username: string;
  cliente?: string | null;
  nomeAtual?: string | null;
  bioAtual?: string | null;
  link?: string | null;
  perfil?: { niche: string; city: string | null; audience: string; offer: string | null; differentials: string | null; tone: string | null; cta: string | null } | null;
};

export function promptBio(d: DadosPerfil) {
  const p = d.perfil;
  const dados = [
    `@${d.username}${d.cliente ? ` (cliente: ${d.cliente})` : ""}`,
    `Nome atual no Instagram: ${d.nomeAtual || "(não informado)"}`,
    `Bio atual: ${d.bioAtual ? `\n"""\n${d.bioAtual}\n"""` : "(não informada)"}`,
    `Link: ${d.link || "(nenhum)"}`,
    p ? `Nicho: ${p.niche}\nPúblico: ${p.audience}${p.offer ? `\nProdutos e serviços: ${p.offer}` : ""}${p.differentials ? `\nDiferenciais: ${p.differentials}` : ""}${p.city ? `\nCidade: ${p.city}` : ""}${p.tone ? `\nTom de voz: ${p.tone}` : ""}${p.cta ? `\nChamada preferida: ${p.cta}` : ""}` : "(sem perfil de conteúdo cadastrado: use só o que dá para concluir do @, do nome e da bio atual)",
  ].join("\n");
  return `Você escreve bios de Instagram que convertem visitas em seguidores e cliques no link. Escreva em português do Brasil.

Dados do perfil:
${dados}

Regras (siga todas):
- Fórmula de 3 linhas. Linha 1: o que o perfil faz e para quem, com a palavra do nicho escrita por extenso. Linha 2: prova ou diferencial (credencial, diferencial ou posição) que separe de perfis parecidos. Linha 3: UMA chamada para ação apontando para o link.
- A bio inteira (3 linhas somadas, com espaços e quebras) tem no máximo ${BIO_MAX} caracteres. Cada linha com no máximo 50 caracteres.
- Nome (campo Nome do Instagram) no formato "Nome · palavra do nicho", com no máximo ${NOME_MAX} caracteres.
- No máximo 1 emoji por linha, no começo da linha. Pode não usar emoji.
- Sem hashtags, sem @ de outras contas, sem frase motivacional, sem "DM para parcerias". Cidade só se for negócio local.
- NÃO invente números, prêmios, anos de experiência, registros ou clientes que não estejam nos dados. Se não houver prova nos dados, use um diferencial ou uma posição que dá para concluir dos dados.
- As 3 opções devem ser diferentes entre si (ângulos diferentes na linha 2 e chamadas diferentes na linha 3).

Responda apenas com um JSON, sem texto antes ou depois, neste formato:
{"opcoes": [{"nome": "...", "linhas": ["linha 1", "linha 2", "linha 3"]}, {"nome": "...", "linhas": ["...", "...", "..."]}, {"nome": "...", "linhas": ["...", "...", "..."]}]}`;
}

export function parseOpcoes(text: string): OpcaoBio[] {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return [];
  try {
    const o = JSON.parse(m[0]) as { opcoes?: unknown };
    if (!Array.isArray(o.opcoes)) return [];
    return o.opcoes
      .map((x) => {
        const r = x as { nome?: unknown; linhas?: unknown };
        const nome = typeof r.nome === "string" ? r.nome.trim().slice(0, 120) : "";
        const linhas = Array.isArray(r.linhas) ? r.linhas.filter((l): l is string => typeof l === "string").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, 4) : [];
        return { nome, linhas };
      })
      .filter((x) => x.nome && x.linhas.length)
      .slice(0, 3);
  } catch {
    return [];
  }
}

/** Divide uma bio já pronta nas 3 caixas do editor (o que passar da 3ª linha vai junto na última). */
export function separarLinhas(bio: string): [string, string, string] {
  const l = bio.replace(/\r\n?/g, "\n").split("\n").map((x) => x.trim()).filter(Boolean);
  return [l[0] ?? "", l[1] ?? "", l.slice(2).join(" ")];
}
