import {
  episodes,
  getAICompanyMentionStats,
  getEffectiveMentionCounts,
  getLeaderboardProducts,
  getProduct,
  getMentionsInYear,
  resolveParent,
  getPerson,
  getYears,
} from "./data-utils.ts";

/** Posição com empate: quem tem o mesmo número divide a posição (1, 1, 3). */
function withTiedRanks<T>(items: T[], value: (item: T) => number): (T & { rank: number })[] {
  let rank = 0;
  let previous: number | undefined;
  return items.map((item, i) => {
    const v = value(item);
    if (v !== previous) rank = i + 1;
    previous = v;
    return { ...item, rank };
  });
}

export type YearTotals = { mentions: number; episodes: number; products: number; people: number };

function yearTotals(year: string): YearTotals {
  const list = getMentionsInYear(year);
  return {
    mentions: list.length,
    episodes: episodes.filter((e) => e.date.startsWith(year)).length,
    products: getLeaderboardProducts(year).length,
    people: new Set(list.map((m) => m.personId)).size,
  };
}

/** Anos com retrospectiva (todos os que têm episódio), do mais recente para o mais antigo. */
export function getRetrospectiveYears(): string[] {
  return getYears();
}

/**
 * Retrospectiva de um ano. Critérios:
 * - produtos: menções do ano, contadas por família (variantes no pai, combos para cada produto);
 * - pessoas: em quantos episódios do ano a pessoa mandou produto, sem os hosts (como o podcast conta).
 */
function computeYearInReview(year: string) {
  const years = getYears();
  if (!years.includes(year)) return undefined;
  const previousYear = years.find((y) => y < year);

  const yearEpisodes = episodes.filter((e) => e.date.startsWith(year)).sort((a, b) => a.date.localeCompare(b.date));
  const yearMentions = getMentionsInYear(year);
  const hostIds = new Set(yearEpisodes.flatMap((e) => e.hosts));

  // Produtos do ano, com em quantos episódios do ano apareceram. Uma passada só pelas menções
  // do ano, creditando a família como em getEffectiveMentionCounts (variante → pai, combo → cada produto).
  const episodesByProduct = new Map<string, Set<number>>();
  for (const m of yearMentions) {
    const product = getProduct(m.productId);
    if (!product) continue;
    const credited = product.alsoCredits?.length ? product.alsoCredits : [m.productId];
    for (const id of credited.map(resolveParent)) {
      episodesByProduct.set(id, (episodesByProduct.get(id) ?? new Set()).add(m.episodeId));
    }
  }
  const products = withTiedRanks(
    getLeaderboardProducts(year).map((p) => ({ ...p, episodeCount: episodesByProduct.get(p.id)?.size ?? 0 })),
    (p) => p.mentionCount,
  );

  // Pessoas: episódios em que mandaram produto; desempate por menções, depois nome
  const byPerson = new Map<string, { episodes: Set<number>; mentions: number }>();
  for (const m of yearMentions) {
    const entry = byPerson.get(m.personId) ?? { episodes: new Set<number>(), mentions: 0 };
    entry.episodes.add(m.episodeId);
    entry.mentions++;
    byPerson.set(m.personId, entry);
  }
  const allPeople = Array.from(byPerson.entries())
    .map(([id, e]) => ({ id, name: getPerson(id)?.name ?? id, episodeCount: e.episodes.size, mentionCount: e.mentions }))
    .sort((a, b) => b.episodeCount - a.episodeCount || b.mentionCount - a.mentionCount || a.name.localeCompare(b.name, "pt-BR"));
  const listeners = withTiedRanks(
    allPeople.filter((p) => !hostIds.has(p.id)),
    (p) => p.episodeCount,
  );
  const hosts = allPeople.filter((p) => hostIds.has(p.id));

  // Estreias: produtos (família) cuja primeira menção foi neste ano
  const firstYear = new Map<string, string>();
  for (const y of [...years].reverse()) {
    for (const id of Array.from(getEffectiveMentionCounts(getMentionsInYear(y)).keys())) {
      if (!firstYear.has(id)) firstYear.set(id, y);
    }
  }
  const debuts = previousYear ? products.filter((p) => firstYear.get(p.id) === year) : [];

  // Quem mais cresceu em menções em relação ao ano anterior (entre os que já tinham aparecido)
  const previousCounts = previousYear ? getEffectiveMentionCounts(getMentionsInYear(previousYear)) : new Map<string, number>();
  const climbers = products
    .filter((p) => (previousCounts.get(p.id) ?? 0) > 0)
    .map((p) => ({ id: p.id, name: p.name, before: previousCounts.get(p.id)!, after: p.mentionCount }))
    .filter((p) => p.after > p.before)
    .sort((a, b) => b.after - b.before - (a.after - a.before) || b.after - a.after)
    .slice(0, 5);

  const lastEpisode = yearEpisodes[yearEpisodes.length - 1];

  return {
    year,
    previousYear,
    totals: yearTotals(year),
    previousTotals: previousYear ? yearTotals(previousYear) : undefined,
    firstEpisode: yearEpisodes[0],
    lastEpisode,
    products,
    listeners,
    hosts,
    companies: getAICompanyMentionStats(year).filter((c) => c.mentions > 0),
    debuts,
    climbers,
  };
}

export type YearInReview = NonNullable<ReturnType<typeof computeYearInReview>>;

/**
 * A conta do ano passa por todas as menções várias vezes; como os dados não mudam depois
 * de carregados, guarda o resultado. Sem isso, cada troca de ano refazia a conta umas
 * quatro vezes (página, título, data e JSON-LD) e o clique travava ~200 ms.
 */
const reviewCache = new Map<string, YearInReview>();
export function getYearInReview(year: string): YearInReview | undefined {
  const cached = reviewCache.get(year);
  if (cached) return cached;
  const review = computeYearInReview(year);
  if (review) reviewCache.set(year, review);
  return review;
}

/** Ano em destaque no banner da home: dezembro mostra o ano corrente, janeiro o anterior. */
export function getBannerYear(today = new Date()): string | undefined {
  const month = today.getMonth();
  const year = month === 11 ? String(today.getFullYear()) : month === 0 ? String(today.getFullYear() - 1) : undefined;
  return year && getYears().includes(year) ? year : undefined;
}

export const retrospectivePath = (year: string) => `/retrospectiva/${year}`;

/** "Claude Code, Replit e Claude" para o texto de SEO. */
export function topProductNames(review: YearInReview, n = 3): string[] {
  return review.products.slice(0, n).map((p) => p.name);
}
