import { episodes, getEffectiveMentionCounts, getMentionsInYear, getYears, mentions } from "./data-utils.ts";
import { getYearInReview } from "./retrospective.ts";

export const PANORAMA_PATH = "/retrospectiva/panorama";
const TOP_N = 10;

export type YearStats = {
  year: string;
  episodes: number;
  mentions: number;
  products: number;
  people: number;
  /** Pessoas que mandaram produto pela primeira vez no ano. */
  newPeople: number;
  /** Pessoas que já tinham mandado em algum ano anterior. */
  returningPeople: number;
  newProducts: number;
  /** Participações de ouvintes: cada ouvinte conta uma vez por episódio, mande 1 ou 3 produtos. Sem os hosts. */
  participations: number;
  participationsPerEpisode: number;
};

export type QuarterPace = { label: string; year: string; episodes: number; participationsPerEpisode: number };

/** Uma linha do gráfico de posições: posição e valor em cada ano (undefined = fora do top). */
export type BumpSeries = {
  id: string;
  name: string;
  href: string;
  ranks: Record<string, number | undefined>;
  values: Record<string, number | undefined>;
};

/** Ouvintes que mandaram produto em cada episódio, sem os hosts daquele episódio. */
function listenersByEpisode(): Map<number, Set<string>> {
  const hosts = new Map(episodes.map((e) => [e.id, new Set(e.hosts)]));
  const byEpisode = new Map<number, Set<string>>();
  for (const m of mentions) {
    if (hosts.get(m.episodeId)?.has(m.personId)) continue;
    byEpisode.set(m.episodeId, (byEpisode.get(m.episodeId) ?? new Set()).add(m.personId));
  }
  return byEpisode;
}

function yearlyStats(years: string[]): YearStats[] {
  const listeners = listenersByEpisode();
  const seenPeople = new Set<string>();
  const seenProducts = new Set<string>();
  return years.map((year) => {
    const list = getMentionsInYear(year);
    const yearEpisodes = episodes.filter((e) => e.date.startsWith(year));
    const people = new Set(list.map((m) => m.personId));
    const products = new Set(getEffectiveMentionCounts(list).keys());
    const newPeople = Array.from(people).filter((p) => !seenPeople.has(p)).length;
    const newProducts = Array.from(products).filter((p) => !seenProducts.has(p)).length;
    people.forEach((p) => seenPeople.add(p));
    products.forEach((p) => seenProducts.add(p));

    const participations = yearEpisodes.reduce((acc, e) => acc + (listeners.get(e.id)?.size ?? 0), 0);

    return {
      year,
      episodes: yearEpisodes.length,
      mentions: list.length,
      products: products.size,
      people: people.size,
      newPeople,
      returningPeople: people.size - newPeople,
      newProducts,
      participations,
      participationsPerEpisode: participations / yearEpisodes.length,
    };
  });
}

function quarterlyPace(): QuarterPace[] {
  const listeners = listenersByEpisode();
  const byQuarter = new Map<string, { year: string; q: number; episodes: number; participations: number }>();
  for (const e of episodes) {
    const year = e.date.slice(0, 4);
    const q = Math.floor((Number(e.date.slice(5, 7)) - 1) / 3) + 1;
    const key = `${year}-${q}`;
    const entry = byQuarter.get(key) ?? { year, q, episodes: 0, participations: 0 };
    entry.episodes++;
    entry.participations += listeners.get(e.id)?.size ?? 0;
    byQuarter.set(key, entry);
  }
  return Array.from(byQuarter.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, v]) => ({
      label: `${v.q}º tri ${v.year.slice(2)}`,
      year: v.year,
      episodes: v.episodes,
      participationsPerEpisode: v.participations / v.episodes,
    }));
}

/**
 * Posições ano a ano de quem esteve no top N de algum ano. A posição é a ordem do ranking
 * (empates desempatados como na retrospectiva), para as linhas não se sobreporem.
 */
function bump<T extends { id: string; name: string }>(
  years: string[],
  rankingFor: (year: string) => T[],
  value: (item: T) => number,
  href: (id: string) => string,
): BumpSeries[] {
  const rankings = new Map(years.map((y) => [y, rankingFor(y)]));
  const series = new Map<string, BumpSeries>();
  for (const year of years) {
    rankings.get(year)!.slice(0, TOP_N).forEach((item) => {
      if (!series.has(item.id)) series.set(item.id, { id: item.id, name: item.name, href: href(item.id), ranks: {}, values: {} });
    });
  }
  for (const s of Array.from(series.values())) {
    for (const year of years) {
      const index = rankings.get(year)!.findIndex((item) => item.id === s.id);
      const inTop = index >= 0 && index < TOP_N;
      s.ranks[year] = inTop ? index + 1 : undefined;
      s.values[year] = inTop ? value(rankings.get(year)![index]) : undefined;
    }
  }
  return Array.from(series.values());
}

function computePanorama() {
  const years = [...getYears()].reverse(); // do mais antigo para o mais recente
  const reviews = new Map(years.map((y) => [y, getYearInReview(y)!]));
  return {
    years,
    yearly: yearlyStats(years),
    quarters: quarterlyPace(),
    topN: TOP_N,
    products: bump(years, (y) => reviews.get(y)!.products, (p) => p.mentionCount, (id) => `/produtos/${id}`),
    listeners: bump(years, (y) => reviews.get(y)!.listeners, (p) => p.episodeCount, (id) => `/pessoas/${id}`),
    firstEpisodeId: Math.min(...episodes.map((e) => e.id)),
  };
}

/** Mesmo motivo do cache da retrospectiva: dados fixos depois de carregados, conta feita uma vez. */
let panoramaCache: ReturnType<typeof computePanorama> | undefined;
export function getPanorama() {
  panoramaCache ??= computePanorama();
  return panoramaCache;
}
