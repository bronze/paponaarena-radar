import type { Episode, Product, Mention, Person, RadarData } from "./types";
import { categorySlug } from "./categories.ts";

/*
 * Os dados não são importados aqui, para não entrarem no JavaScript do site.
 * - No navegador, main.tsx busca o JSON gerado no build e chama initData antes de renderizar.
 * - No Node (servidor e scripts), data-static.ts chama initData com client/src/lib/data/.
 */
let episodes: Episode[] = [];
let products: Product[] = [];
let people: Person[] = [];
let mentions: Mention[] = [];
let dataRevisedAt = "";

let productMap = new Map<string, Product>();
let episodeMap = new Map<number, Episode>();
let personMap = new Map<string, Person>();

export function initData(data: RadarData) {
  ({ episodes, products, people, mentions, dataRevisedAt } = data);
  productMap = new Map(products.map((p) => [p.id, p]));
  episodeMap = new Map(episodes.map((e) => [e.id, e]));
  personMap = new Map(people.map((p) => [p.id, p]));
}

export function getProduct(id: string) {
  return productMap.get(id);
}
export function getEpisode(id: number) {
  return episodeMap.get(id);
}
export function getPerson(id: string) {
  return personMap.get(id);
}

export function resolveParent(productId: string): string {
  const product = productMap.get(productId);
  if (!product) return productId;
  if (product.parentId) {
    return resolveParent(product.parentId);
  }
  return productId;
}

function isChild(product: Product): boolean {
  return !!product.parentId;
}

function isCombo(product: Product): boolean {
  return !!product.alsoCredits && product.alsoCredits.length > 0;
}

/** Ano (AAAA) de um episódio, pela data de publicação. */
export function getEpisodeYear(episodeId: number): string | undefined {
  return episodeMap.get(episodeId)?.date.slice(0, 4);
}

/** Anos com episódio, do mais recente para o mais antigo. */
export function getYears(): string[] {
  return Array.from(new Set(episodes.map((e) => e.date.slice(0, 4)))).sort((a, b) => b.localeCompare(a));
}

/** Menções dos episódios publicados no ano; sem ano, todas. */
export function getMentionsInYear(year?: string): Mention[] {
  return year ? mentions.filter((m) => getEpisodeYear(m.episodeId) === year) : mentions;
}

/**
 * Contagem por família: variantes (parentId) somam no produto pai e combos (alsoCredits)
 * contam para cada produto do combo. Por padrão, sobre todas as menções.
 */
export function getEffectiveMentionCounts(list: Mention[] = mentions): Map<string, number> {
  const counts = new Map<string, number>();

  for (const mention of list) {
    const product = productMap.get(mention.productId);
    if (!product) continue;

    if (isCombo(product)) {
      for (const creditId of product.alsoCredits!) {
        const resolvedId = resolveParent(creditId);
        counts.set(resolvedId, (counts.get(resolvedId) || 0) + 1);
      }
    } else {
      const resolvedId = resolveParent(mention.productId);
      counts.set(resolvedId, (counts.get(resolvedId) || 0) + 1);
    }
  }

  return counts;
}

/** Ranking de produtos por menções (contagem por família); com ano, só as menções daquele ano. */
export function getLeaderboardProducts(year?: string) {
  const counts = getEffectiveMentionCounts(getMentionsInYear(year));
  return products
    .filter((p) => !isChild(p) && !isCombo(p))
    .map((p) => ({ ...p, mentionCount: counts.get(p.id) || 0 }))
    .filter((p) => p.mentionCount > 0)
    .sort((a, b) => b.mentionCount - a.mentionCount);
}

export function getCategoryStats() {
  const counts = getEffectiveMentionCounts();
  const catMap = new Map<string, number>();

  for (const product of products) {
    if (isChild(product) || isCombo(product)) continue;
    const count = counts.get(product.id) || 0;
    if (count > 0) {
      catMap.set(product.category, (catMap.get(product.category) || 0) + count);
    }
  }

  return Array.from(catMap.entries())
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);
}

export function getProductsForCategory(category: string) {
  const counts = getEffectiveMentionCounts();
  return products
    .filter((p) => p.category === category && !isChild(p) && !isCombo(p))
    .map((p) => ({ ...p, mentionCount: counts.get(p.id) || 0 }))
    .filter((p) => p.mentionCount > 0)
    .sort((a, b) => b.mentionCount - a.mentionCount);
}

export function getChildProducts(parentId: string) {
  return products.filter((p) => p.parentId === parentId);
}

export function getMentionsForProduct(productId: string): Mention[] {
  const children = products.filter((p) => resolveParent(p.id) === productId);
  const childIds = new Set(children.map((c) => c.id));
  childIds.add(productId);

  const combosCrediting = products.filter(
    (p) => isCombo(p) && p.alsoCredits!.some((c) => childIds.has(c) || resolveParent(c) === productId)
  );
  const comboIds = new Set(combosCrediting.map((c) => c.id));

  return mentions.filter((m) => childIds.has(m.productId) || comboIds.has(m.productId));
}

export function getMentionsForEpisode(episodeId: number) {
  return mentions.filter((m) => m.episodeId === episodeId);
}

export function getMentionsForPerson(personId: string) {
  return mentions.filter((m) => m.personId === personId);
}

export function getEpisodeMentionCount(episodeId: number) {
  return mentions.filter((m) => m.episodeId === episodeId).length;
}

export function getPersonMentionCount(personId: string) {
  return mentions.filter((m) => m.personId === personId).length;
}

export function getMentionsPerEpisodeTrend() {
  const sorted = [...episodes].sort((a, b) => a.date.localeCompare(b.date));
  return sorted.map((ep) => ({
    episode: `#${ep.id}`,
    episodeId: ep.id,
    mentions: getEpisodeMentionCount(ep.id),
    date: ep.date,
  }));
}

export function getParticipantsPerEpisodeTrend() {
  const sorted = [...episodes].sort((a, b) => a.date.localeCompare(b.date));
  return sorted.map((ep) => {
    const epMentions = mentions.filter((m) => m.episodeId === ep.id);
    const uniqueParticipants = new Set(epMentions.map((m) => m.personId)).size;
    return {
      episode: `#${ep.id}`,
      episodeId: ep.id,
      participants: uniqueParticipants,
      date: ep.date,
    };
  });
}

export function getTopProductsAscension(topN = 5) {
  const top = getLeaderboardProducts().slice(0, topN);
  const topIds = new Set(top.map((p) => p.id));
  const sortedEps = [...episodes].sort((a, b) => a.date.localeCompare(b.date));

  const cumulative: Record<string, number> = {};
  for (const p of top) cumulative[p.id] = 0;

  return sortedEps.map((ep) => {
    const epMentions = mentions.filter((m) => m.episodeId === ep.id);
    for (const m of epMentions) {
      const product = productMap.get(m.productId);
      if (!product) continue;
      if (isCombo(product)) {
        for (const creditId of product.alsoCredits!) {
          const resolvedId = resolveParent(creditId);
          if (topIds.has(resolvedId)) cumulative[resolvedId]++;
        }
      } else {
        const resolvedId = resolveParent(m.productId);
        if (topIds.has(resolvedId)) cumulative[resolvedId]++;
      }
    }
    const point: Record<string, string | number> = { episode: `#${ep.id}` };
    for (const p of top) point[p.name] = cumulative[p.id];
    return point;
  });
}

export function getTopProductNames(topN = 5) {
  return getLeaderboardProducts()
    .slice(0, topN)
    .map((p) => p.name);
}

/** Nome original da categoria a partir do slug do endereço; undefined se não existir. */
export function getCategoryBySlug(slug: string): string | undefined {
  return getUniqueCategories().find((c) => categorySlug(c) === slug);
}

export function getUniqueCategories() {
  const cats = new Set<string>();
  for (const p of products) {
    if (!isChild(p) && !isCombo(p)) {
      cats.add(p.category);
    }
  }
  return Array.from(cats);
}

export function getTotalStats() {
  const counts = getEffectiveMentionCounts();
  const parentProducts = products.filter((p) => !isChild(p) && !isCombo(p));
  const productsWithMentions = parentProducts.filter((p) => (counts.get(p.id) || 0) > 0);

  return {
    totalEpisodes: episodes.length,
    totalProducts: productsWithMentions.length,
    totalCategories: getUniqueCategories().length,
    totalPeople: people.length,
    totalMentions: mentions.length,
  };
}

export function getRecentMentions(limit = 10) {
  const sortedEpisodes = [...episodes].sort((a, b) => b.date.localeCompare(a.date));
  const result: Array<{ mention: Mention; episodeDate: string }> = [];

  for (const ep of sortedEpisodes) {
    const epMentions = mentions.filter((m) => m.episodeId === ep.id);
    for (const m of epMentions) {
      result.push({ mention: m, episodeDate: ep.date });
      if (result.length >= limit) return result;
    }
  }
  return result;
}

export function getParticipantsForEpisode(episodeId: number) {
  const epMentions = mentions.filter((m) => m.episodeId === episodeId);
  const personIds = new Set(epMentions.map((m) => m.personId));
  return Array.from(personIds)
    .map((id) => personMap.get(id))
    .filter((p): p is Person => p !== undefined);
}

/** Quem apresentou o episódio: hosts e cohosts, na ordem do dado (ids inexistentes são ignorados). */
export function getEpisodeCast(episodeId: number) {
  const episode = episodeMap.get(episodeId);
  const resolve = (ids: string[] = []) =>
    ids.map((id) => personMap.get(id)).filter((p): p is Person => p !== undefined);
  return { hosts: resolve(episode?.hosts), cohosts: resolve(episode?.cohosts) };
}

/** Em quantos episódios a pessoa foi host e em quantos foi cohost. */
export function getPersonRoleCounts(personId: string) {
  return {
    host: episodes.filter((e) => e.hosts.includes(personId)).length,
    cohost: episodes.filter((e) => e.cohosts?.includes(personId)).length,
  };
}

export function getLastEpisode() {
  return [...episodes].sort((a, b) => b.date.localeCompare(a.date))[0];
}

/** Data da última atualização do site (AAAA-MM-DD): último episódio ou última correção nos dados. */
export function getLastUpdated() {
  const episodeDate = getLastEpisode().date;
  return dataRevisedAt > episodeDate ? dataRevisedAt : episodeDate;
}

export function getAICompanyMentionStats(year?: string) {
  const counts = getEffectiveMentionCounts(getMentionsInYear(year));
  const sum = (ids: string[]) =>
    ids.reduce((acc, id) => acc + (counts.get(id) ?? 0), 0);
  const breakdown = (ids: string[]) =>
    ids
      .map(id => ({ name: productMap.get(id)?.name ?? id, mentions: counts.get(id) ?? 0 }))
      .filter(d => d.mentions > 0)
      .sort((a, b) => b.mentions - a.mentions);

  return [
    { company: "Anthropic", mentions: sum(["claude", "claude-code", "claude-design"]), color: "#d97706", breakdown: breakdown(["claude", "claude-code", "claude-design"]) },
    { company: "OpenAI",    mentions: sum(["chatgpt", "codex-openai", "openai"]), color: "#10a37f", breakdown: breakdown(["chatgpt", "codex-openai", "openai"]) },
    { company: "Google",    mentions: sum(["gemini", "google-flow"]), color: "#4285F4", breakdown: breakdown(["gemini", "google-flow"]) },
    { company: "Replit",    mentions: sum(["replit", "replit-canvas"]), color: "#F26207", breakdown: breakdown(["replit", "replit-canvas"]) },
    { company: "Cursor",    mentions: sum(["cursor", "combo-cursor-claude-code"]), color: "#8B5CF6", breakdown: breakdown(["cursor", "combo-cursor-claude-code"]) },
    { company: "Microsoft", mentions: sum(["copilot"]), color: "#0078D4", breakdown: breakdown(["copilot"]) },
    { company: "xAI",       mentions: sum(["grok", "grok-4-5", "grokbot"]), color: "#64748B", breakdown: breakdown(["grok", "grok-4-5", "grokbot"]) },
  ].sort((a, b) => b.mentions - a.mentions);
}

export { episodes, products, people, mentions };
