import { episodes, products, people } from "../../client/src/lib/data/index.ts";
import { getCategoryBySlug, getUniqueCategories, getYears } from "../../client/src/lib/data-utils.ts";
import { retrospectivePath } from "../../client/src/lib/retrospective.ts";
import { categoryPath } from "../../client/src/lib/categories.ts";
import { getLastModified, SITE_URL } from "../../client/src/lib/seo.ts";

const episodeIds = new Set(episodes.map((e) => String(e.id)));
const productIds = new Set(products.map((p) => p.id));
const personIds = new Set(people.map((p) => p.id));

const listRoutes = ["/episodios", "/produtos", "/categorias", "/pessoas", "/sobre"];

/**
 * Todas as rotas que existem no site, cada uma vira um HTML no build.
 * Inclui as variações de produto (parentId): a página delas existe, com canonical no pai.
 */
export function knownRoutes(): string[] {
  return [
    "/",
    ...listRoutes,
    ...episodes.map((e) => `/episodios/${e.id}`),
    ...products.map((p) => `/produtos/${encodeURIComponent(p.id)}`),
    ...people.map((p) => `/pessoas/${encodeURIComponent(p.id)}`),
    ...getUniqueCategories().map((c) => categoryPath(c)),
    ...getYears().map(retrospectivePath),
    "/retrospectiva/crescimento",
  ];
}

export function isKnownRoute(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/" || listRoutes.includes(path)) return true;

  const [, section, rawId, ...rest] = path.split("/");
  if (!rawId || rest.length > 0) return false;

  let id: string;
  try {
    id = decodeURIComponent(rawId);
  } catch {
    return false;
  }

  switch (section) {
    case "episodios":
      return episodeIds.has(id);
    case "produtos":
      return productIds.has(id);
    case "pessoas":
      return personIds.has(id);
    case "categorias":
      return getCategoryBySlug(id) !== undefined;
    case "retrospectiva":
      return id === "crescimento" || getYears().includes(id);
    default:
      return false;
  }
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function buildSitemap(): string {
  const paths: string[] = [
    "/",
    ...listRoutes,
    ...episodes.map((e) => `/episodios/${e.id}`),
    // produtos filhos (parentId) são variações; a página canônica é a do pai
    ...products.filter((p) => !p.parentId).map((p) => `/produtos/${encodeURIComponent(p.id)}`),
    ...people.map((p) => `/pessoas/${encodeURIComponent(p.id)}`),
    ...getUniqueCategories().map((c) => categoryPath(c)),
    ...getYears().map(retrospectivePath),
  ];

  const body = paths
    .map((path) => {
      const loc = escapeXml(`${SITE_URL}${path === "/" ? "/" : path}`);
      return `  <url><loc>${loc}</loc><lastmod>${getLastModified(path)}</lastmod></url>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}
