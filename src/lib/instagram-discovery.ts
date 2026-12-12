/**
 * Consulta de perfil pelo @ via Zernio (zernio.com), que usa o Business Discovery oficial da Meta:
 * lê dados públicos de perfis comerciais ou de criador.
 * Chave ZERNIO_API_KEY (Zernio → API keys): no ar é um segredo do painel do Cloudflare (Workers > rec-producer > Settings > Variables and Secrets); no computador, fica no .env. Opcional: ZERNIO_ACCOUNT_ID (senão usa a 1ª conta do
 * Instagram conectada por login do Facebook) e ZERNIO_API_URL (padrão https://zernio.com/api/v1).
 */
export const discoveryConfigured = () => !!process.env.ZERNIO_API_KEY?.trim();

export class DiscoveryError extends Error {}

export type PerfilPublico = {
  username: string;
  name?: string;
  biography?: string;
  website?: string;
  followers?: number;
  mediaCount?: number;
  captions: string[];
};

/** "@Fulano.Silva", "instagram.com/fulano.silva/" → "fulano.silva" */
export function normalizeUsername(raw: string) {
  const s = raw.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/^@+/, "").replace(/[/?#].*$/, "").toLowerCase();
  return /^[a-z0-9._]{1,30}$/.test(s) ? s : null;
}

const base = () => (process.env.ZERNIO_API_URL?.trim() || "https://zernio.com/api/v1").replace(/\/+$/, "");

async function zernio(path: string) {
  let res: Response;
  try {
    res = await fetch(base() + path, { headers: { Authorization: `Bearer ${process.env.ZERNIO_API_KEY!.trim()}` }, signal: AbortSignal.timeout(20_000), cache: "no-store" });
  } catch {
    throw new DiscoveryError("Não foi possível falar com o Zernio agora. Tente de novo.");
  }
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  return { res, body, code: String((body?.code ?? body?.error ?? "") as string) };
}

type Conta = { _id: string; platform?: string; username?: string; metadata?: { loginMethod?: string } };

/** Conta do Instagram da REC conectada no Zernio (precisa ser por login do Facebook). */
async function contaId() {
  const fixo = process.env.ZERNIO_ACCOUNT_ID?.trim();
  if (fixo) return fixo;
  const { res, body } = await zernio("/accounts");
  if (res.status === 401) throw new DiscoveryError("A chave do Zernio é inválida. Gere outra no Zernio (API keys) e troque o segredo ZERNIO_API_KEY no painel do Cloudflare.");
  const contas = ((body?.accounts ?? []) as Conta[]).filter((a) => a.platform === "instagram");
  const fb = contas.find((a) => a.metadata?.loginMethod === "facebook_login");
  if (fb) return fb._id;
  if (contas.length) throw new DiscoveryError("O Instagram está conectado no Zernio pelo login do Instagram. Para puxar perfis, reconecte pelo login do Facebook.");
  throw new DiscoveryError("Nenhuma conta do Instagram conectada no Zernio.");
}

export async function fetchPerfilPublico(raw: string): Promise<PerfilPublico> {
  if (!discoveryConfigured()) throw new DiscoveryError("A integração com o Zernio ainda não está configurada.");
  const username = normalizeUsername(raw);
  if (!username) throw new DiscoveryError("Informe um @ válido do Instagram.");
  const id = await contaId();
  const { res, body, code } = await zernio(`/accounts/${encodeURIComponent(id)}/instagram/business-discovery?username=${encodeURIComponent(username)}&limit=12`);
  if (!res.ok || !body?.profile) {
    if (res.status === 401) throw new DiscoveryError("A chave do Zernio é inválida. Gere outra no Zernio (API keys) e troque o segredo ZERNIO_API_KEY no painel do Cloudflare.");
    if (res.status === 402) throw new DiscoveryError("O Zernio pediu pagamento: confira o plano da conta.");
    if (res.status === 429) throw new DiscoveryError("Muitas consultas seguidas. Espere um pouco e tente de novo.");
    if (code.includes("requires_facebook_login")) throw new DiscoveryError("Reconecte o Instagram no Zernio pelo login do Facebook para puxar perfis.");
    if (res.status === 404 && !code.includes("account_not_found")) throw new DiscoveryError(`Não achei @${username}. Só dá para puxar perfis comerciais ou de criador; perfis pessoais ou privados precisam ser preenchidos à mão.`);
    if (res.status === 404 || res.status === 409) throw new DiscoveryError("A conta do Instagram no Zernio não foi encontrada ou precisa ser reconectada.");
    throw new DiscoveryError("O Zernio recusou a consulta. Tente de novo mais tarde.");
  }
  const p = body.profile as { username?: string; name?: string | null; biography?: string | null; website?: string | null; followersCount?: number | null; mediaCount?: number | null };
  const media = (body.media ?? []) as { caption?: string | null }[];
  return {
    username: p.username ?? username,
    name: p.name ?? undefined,
    biography: p.biography ?? undefined,
    website: p.website ?? undefined,
    followers: p.followersCount ?? undefined,
    mediaCount: p.mediaCount ?? undefined,
    captions: media.map((m) => (m.caption ?? "").trim()).filter(Boolean).map((c) => c.slice(0, 600)),
  };
}

export const RASCUNHO_KEYS = ["niche", "city", "audience", "offer", "differentials", "tone", "cta"] as const;
export type Rascunho = Partial<Record<(typeof RASCUNHO_KEYS)[number], string>>;

export function rascunhoPrompt(p: PerfilPublico) {
  return `Abaixo estão os dados públicos de um perfil comercial do Instagram. Monte um rascunho do perfil de conteúdo dessa empresa para uma produtora de vídeo escrever roteiros para ela.
Use só o que dá para concluir dos dados; quando não der para saber, deixe o campo vazio (""). Não invente números, endereços nem nomes.

@${p.username}${p.name ? ` (${p.name})` : ""}
Bio: ${p.biography || "(vazia)"}
Site: ${p.website || "(nenhum)"}
Legendas recentes:
${p.captions.length ? p.captions.map((c, i) => `${i + 1}. ${c}`).join("\n") : "(nenhuma)"}

Responda apenas com um JSON, sem texto antes ou depois, com estas chaves (todas texto em português):
{"niche": "nicho / segmento", "city": "cidade, se aparecer", "audience": "público-alvo provável", "offer": "produtos e serviços", "differentials": "diferenciais que o perfil destaca", "tone": "tom de voz das legendas", "cta": "chamada que o perfil costuma usar (ex.: WhatsApp, link da bio)"}`;
}

export function parseRascunho(text: string): Rascunho {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return {};
  try {
    const o = JSON.parse(m[0]) as Record<string, unknown>;
    const r: Rascunho = {};
    for (const k of RASCUNHO_KEYS) if (typeof o[k] === "string" && (o[k] as string).trim()) r[k] = (o[k] as string).trim().slice(0, 2000);
    return r;
  } catch {
    return {};
  }
}
