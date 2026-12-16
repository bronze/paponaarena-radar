import { categoryLabel, categoryPath } from "../../client/src/lib/categories.ts";
import {
  episodes,
  getCategoryBySlug,
  getEpisode,
  getEpisodeCast,
  getLeaderboardProducts,
  getMentionsForEpisode,
  getMentionsForPerson,
  getMentionsForProduct,
  getPerson,
  getProduct,
  getProductsForCategory,
  getUniqueCategories,
  getLastEpisode,
  getLastUpdated,
  getYears,
  people,
  resolveParent,
} from "../../client/src/lib/data-utils.ts";
import { formatLongDate } from "../../client/src/lib/dates.ts";
import { getAboutCopy, getThousandthMention, MAINTAINER, BUILT_WITH } from "../../client/src/lib/about.ts";
import { categorySummary, episodeSummary, homeSummary, personSummary, productSummary } from "../../client/src/lib/summaries.ts";
import { getYearInReview } from "../../client/src/lib/retrospective.ts";
import { getPanorama } from "../../client/src/lib/panorama.ts";
import { getJsonLd, getPageMeta, SITE_NAME, SITE_URL, SPOTIFY_SHOW_URL, YOUTUBE_CHANNEL_URL } from "../../client/src/lib/seo.ts";

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const link = (href: string, text: string) => `<a href="${esc(href)}">${esc(text)}</a>`;
const list = (items: string[]) => (items.length ? `<ul>${items.map((i) => `<li>${i}</li>`).join("")}</ul>` : "");
const productLink = (id: string) => {
  const parentId = resolveParent(id);
  const product = getProduct(parentId);
  return product ? link(`/produtos/${encodeURIComponent(parentId)}`, product.name) : "";
};
const episodeLink = (id: number) => {
  const episode = getEpisode(id);
  return episode ? link(`/episodios/${id}`, `Ep${id} – ${episode.title}`) : "";
};
const sortedEpisodes = () => [...episodes].sort((a, b) => b.date.localeCompare(a.date));
const unique = <T,>(items: T[]) => Array.from(new Set(items));

const nav = `<nav>${[
  link("/", "Início"),
  link("/episodios", "Episódios"),
  link("/produtos", "Produtos"),
  link("/categorias", "Categorias"),
  link("/pessoas", "Pessoas"),
  link("/sobre", "Sobre"),
].join(" · ")}</nav>`;

function milestoneHtml(): string {
  const m = getThousandthMention();
  if (!m) return "";
  return (
    `<h2>O produto nº 1.000</h2>` +
    `<p>O milésimo produto da semana registrado no Radar foi ${link(`/produtos/${encodeURIComponent(m.product.id)}`, m.product.name)}, ` +
    `citado por ${link(`/pessoas/${encodeURIComponent(m.person.id)}`, m.person.name)} no episódio ${episodeLink(m.episode.id)}.</p>`
  );
}

function footer(): string {
  const last = getLastEpisode();
  const updated = getLastUpdated();
  return (
    `<footer><p>Atualizado em <time datetime="${updated}">${esc(formatLongDate(updated))}</time>. ` +
    `Último episódio: ${episodeLink(last.id)}.</p></footer>`
  );
}

/** Conteúdo semântico com links reais, para crawlers que não executam JS. */
function bodyContent(pathname: string): string {
  const meta = getPageMeta(pathname);
  const path = meta.canonicalPath;
  const [, section, rawId] = path.split("/");
  // o resumo (frase com números) abre a página; sem ele, vale a description
  const heading = (text: string, summary = "") => `<h1>${esc(text)}</h1><p>${esc(summary || meta.description)}</p>`;

  if (meta.noindex) {
    return `<h1>Página não encontrada</h1><p>${link("/", `Voltar para ${SITE_NAME}`)}</p>`;
  }

  if (path === "/") {
    return (
      heading(`${SITE_NAME} – Produtos da Semana`) +
      `<p>${esc(homeSummary())}</p>` +
      `<h2>Produtos mais citados</h2>` +
      list(getLeaderboardProducts().slice(0, 15).map((p) => productLink(p.id))) +
      `<h2>Episódios recentes</h2>` +
      list(sortedEpisodes().slice(0, 10).map((e) => episodeLink(e.id)))
    );
  }

  if (!rawId) {
    switch (section) {
      case "episodios":
        return heading("Episódios") + list(sortedEpisodes().map((e) => episodeLink(e.id)));
      case "produtos":
        return heading("Produtos") + list(getLeaderboardProducts().map((p) => productLink(p.id)));
      case "categorias":
        return (
          heading("Categorias") +
          list(getUniqueCategories().map((c) => link(categoryPath(c), categoryLabel(c))))
        );
      case "sobre": {
        const copy = getAboutCopy();
        return (
          heading("Sobre o Papo na Arena Radar") +
          `<p>${esc(copy.fan)}</p>` +
          `<h2>O podcast Papo na Arena</h2><p>${esc(copy.podcast)}</p>` +
          `<p>Hosts: ${link("/pessoas/arthur", "Arthur")} e ${link("/pessoas/aiquis", "Aíquis")}.</p>` +
          list([link(SPOTIFY_SHOW_URL, "Ouvir no Spotify"), link(YOUTUBE_CHANNEL_URL, "Assistir no YouTube")]) +
          `<h2>O que é este site</h2><p>${esc(copy.site)}</p>` +
          milestoneHtml() +
          `<h2>Retrospectivas</h2>` +
          list([...getYears().map((y) => link(`/retrospectiva/${y}`, `Retrospectiva ${y}`)), link("/retrospectiva/panorama", "Panorama de todos os anos")]) +
          `<h2>Quem faz</h2><p>${esc(copy.maintainer)}</p>` +
          list([link(MAINTAINER.siteUrl, "carlosbronze.com"), link(MAINTAINER.linkedinUrl, "LinkedIn")]) +
          `<p>Este site é feito com ${link(BUILT_WITH.claudeCode.url, BUILT_WITH.claudeCode.name)} e hospedado na ${link(BUILT_WITH.vercel.url, BUILT_WITH.vercel.name)}.</p>` +
          `<p>Para IAs e agentes: ${link("/llms.txt", "llms.txt")} · ${link("/llms-full.txt", "acervo completo (llms-full.txt)")}</p>`
        );
      }
      case "pessoas":
        return heading("Pessoas") + list(people.map((p) => link(`/pessoas/${encodeURIComponent(p.id)}`, p.name)));
    }
  }

  const id = decodeURIComponent(rawId);

  if (section === "episodios") {
    const episode = getEpisode(Number(id))!;
    const items = unique(getMentionsForEpisode(episode.id).map((m) => resolveParent(m.productId)));
    const external = [
      episode.youtubeLink && link(episode.youtubeLink, "Assistir no YouTube"),
      episode.spotifyLink && link(episode.spotifyLink, "Ouvir no Spotify"),
    ].filter(Boolean) as string[];
    const cast = getEpisodeCast(episode.id);
    const castLinks = [...cast.hosts, ...cast.cohosts].map((p) => link(`/pessoas/${encodeURIComponent(p.id)}`, p.name));
    return (
      heading(episode.title, episodeSummary(episode.id)) +
      (castLinks.length ? `<p>Com ${castLinks.join(", ")}</p>` : "") +
      `<p>Publicado em ${esc(episode.date)}</p>` +
      list(external) +
      `<h2>Produtos citados</h2>` +
      list(items.map(productLink))
    );
  }

  if (section === "produtos") {
    const product = getProduct(id)!;
    const canonical = getProduct(resolveParent(product.id)) ?? product;
    // uma linha por menção: em qual episódio, quem recomendou e com que contexto
    const rows = [...getMentionsForProduct(canonical.id)]
      .sort((a, b) => b.episodeId - a.episodeId)
      .map((m) => {
        const person = getPerson(m.personId);
        const cited = getProduct(m.productId);
        // variação ou combo (ex.: "Claude Opus 5.5" na página do Claude) aparece com o nome usado
        const details = [cited && cited.id !== canonical.id ? `como ${cited.name}` : "", m.context ?? ""]
          .filter(Boolean)
          .map(esc)
          .join("; ");
        const who = person ? link(`/pessoas/${encodeURIComponent(person.id)}`, person.name) : esc(m.personId);
        return `<tr><td>${episodeLink(m.episodeId)}</td><td>${who}</td><td>${details}</td></tr>`;
      });
    return (
      heading(canonical.name, productSummary(canonical.id)) +
      `<p>Categoria: ${link(categoryPath(canonical.category), categoryLabel(canonical.category))}</p>` +
      (canonical.url ? `<p>Site oficial: ${link(canonical.url, canonical.url)}</p>` : "") +
      `<h2>Menções no Papo na Arena</h2>` +
      (rows.length
        ? `<table><thead><tr><th>Episódio</th><th>Quem recomendou</th><th>Detalhes</th></tr></thead><tbody>${rows.join("")}</tbody></table>`
        : "")
    );
  }

  if (section === "pessoas") {
    const person = getPerson(id)!;
    const mentions = getMentionsForPerson(person.id);
    return (
      heading(person.name, personSummary(person.id)) +
      `<h2>Produtos recomendados</h2>` +
      list(unique(mentions.map((m) => resolveParent(m.productId))).map(productLink)) +
      `<h2>Episódios</h2>` +
      list(unique(mentions.map((m) => m.episodeId)).sort((a, b) => b - a).map(episodeLink))
    );
  }

  if (section === "retrospectiva" && id === "panorama") {
    const g = getPanorama();
    return (
      heading(`Panorama ${g.years[0]}–${g.years[g.years.length - 1]}`) +
      `<h2>Ano a ano</h2>` +
      list(g.yearly.map((r) => `${r.year}: ${r.mentions} menções, ${r.episodes} episódios, ${r.products} produtos, ${r.people} pessoas (${r.newPeople} pela primeira vez)`)) +
      `<h2>Retrospectivas</h2>` +
      list(g.years.map((y) => link(`/retrospectiva/${y}`, `Retrospectiva ${y}`)))
    );
  }

  if (section === "retrospectiva") {
    const review = getYearInReview(id)!;
    const personLink = (p: { id: string; name: string }) => link(`/pessoas/${encodeURIComponent(p.id)}`, p.name);
    return (
      heading(`Retrospectiva ${review.year}`) +
      `<p>${review.totals.mentions} menções de ${review.totals.products} produtos, feitas por ${review.totals.people} pessoas em ${review.totals.episodes} episódios, do ${episodeLink(review.firstEpisode.id)} ao ${episodeLink(review.lastEpisode.id)}.</p>` +
      `<h2>Produtos do ano</h2>` +
      `<ol>${review.products.slice(0, 20).map((p) => `<li>${productLink(p.id)}: ${p.mentionCount} menções</li>`).join("")}</ol>` +
      `<h2>Quem mais mandou produto (episódios com envio)</h2>` +
      `<ol>${review.listeners.slice(0, 20).map((p) => `<li>${personLink(p)}: ${p.episodeCount} episódios</li>`).join("")}</ol>` +
      (review.companies.length
        ? `<h2>Por empresa de IA</h2>` + list(review.companies.map((c) => `${esc(c.company)}: ${c.mentions} menções`))
        : "") +
      (review.debuts.length ? `<h2>Estreias</h2>` + list(review.debuts.slice(0, 20).map((p) => productLink(p.id))) : "")
    );
  }

  // categorias: o endereço traz o slug em português, os dados usam o nome original
  const category = getCategoryBySlug(id)!;
  return heading(categoryLabel(category), categorySummary(category)) + list(getProductsForCategory(category).map((p) => productLink(p.id)));
}

function replaceMeta(html: string, attr: "name" | "property", key: string, content: string): string {
  const tag = `<meta ${attr}="${key}" content="${esc(content)}">`;
  const re = new RegExp(`<meta ${attr}="${key}" content="[^"]*"\\s*/?>`);
  return re.test(html) ? html.replace(re, () => tag) : html.replace("</head>", () => `    ${tag}\n  </head>`);
}

function renderPage(template: string, pathname: string): string {
  const meta = getPageMeta(pathname);
  const url = `${SITE_URL}${meta.canonicalPath === "/" ? "/" : meta.canonicalPath}`;

  let html = template.replace(/<title>[^<]*<\/title>/, () => `<title>${esc(meta.title)}</title>`);
  html = html.replace(/<link rel="canonical" href="[^"]*"\s*\/?>/, () => `<link rel="canonical" href="${esc(url)}">`);
  html = replaceMeta(html, "name", "description", meta.description);
  html = replaceMeta(html, "name", "robots", meta.noindex ? "noindex, follow" : "index, follow");
  html = replaceMeta(html, "property", "og:url", url);
  html = replaceMeta(html, "property", "og:title", meta.title);
  html = replaceMeta(html, "property", "og:description", meta.description);
  html = replaceMeta(html, "name", "twitter:title", meta.title);
  html = replaceMeta(html, "name", "twitter:description", meta.description);

  const jsonLd = getJsonLd(pathname);
  if (jsonLd.length) {
    // "<" escapado para que o JSON nunca feche o <script> por acidente
    const json = JSON.stringify({ "@context": "https://schema.org", "@graph": jsonLd }).replace(/</g, "\\u003c");
    html = html.replace(
      "</head>",
      () => `    <script id="route-jsonld" type="application/ld+json">${json}</script>\n  </head>`,
    );
  }

  // Visualmente oculto: o React substitui o #root no primeiro render.
  const fallback =
    `<div id="seo-fallback" style="position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden">` +
    `${nav}<main>${bodyContent(pathname)}</main>${footer()}</div>`;
  return html.replace('<div id="root"></div>', () => `<div id="root">${fallback}</div>`);
}

/** Devolve o HTML da rota, com head e conteúdo já preenchidos. */
export function prerender(template: string, pathname: string): string {
  return renderPage(template, pathname);
}
