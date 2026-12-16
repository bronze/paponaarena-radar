import { Link } from "wouter";
import { lazy, Suspense } from "react";
import { posthog } from "@/lib/analytics";
import { BarChart3, ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LatestEpisode } from "@/components/latest-episode";
import { StatBand } from "@/components/stat-band";
import {
  episodes,
  getTotalStats,
  getLeaderboardProducts,
  getMentionsPerEpisodeTrend,
  getParticipantsPerEpisodeTrend,
  getProduct,
  getMentionsForEpisode,
  getEpisodeCast,
  resolveParent,
  getTopProductsAscension,
  getTopProductNames,
  getAICompanyMentionStats,
} from "@/lib/data-utils";
import { joinNames } from "@/lib/text";
import { getBannerYear, getYearInReview, retrospectivePath } from "@/lib/retrospective";

const TopProductsChart = lazy(() => import("./dashboard-charts").then((m) => ({ default: m.TopProductsChart })));
const AiCompanyChart = lazy(() => import("./dashboard-charts").then((m) => ({ default: m.AiCompanyChart })));
const AscensionChart = lazy(() => import("./dashboard-charts").then((m) => ({ default: m.AscensionChart })));
const TrendChart = lazy(() => import("./dashboard-charts").then((m) => ({ default: m.TrendChart })));
const ParticipantsChart = lazy(() => import("./dashboard-charts").then((m) => ({ default: m.ParticipantsChart })));

export default function Dashboard() {
  const stats = getTotalStats();
  const topProducts = getLeaderboardProducts().slice(0, 10);
  const trend = getMentionsPerEpisodeTrend();
  const participantsTrend = getParticipantsPerEpisodeTrend();

  const ascensionData = getTopProductsAscension(6);
  const topProductNames = getTopProductNames(6);
  const aiCompanyStats = getAICompanyMentionStats();

  const latestEpisode = [...episodes].sort((a, b) => b.date.localeCompare(a.date))[0];
  const latestMentions = getMentionsForEpisode(latestEpisode.id);
  const latestProducts = Array.from(
    latestMentions.reduce((acc, m) => {
      const id = resolveParent(m.productId);
      acc.set(id, (acc.get(id) || 0) + 1);
      return acc;
    }, new Map<string, number>())
  )
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => getProduct(id))
    .filter((p) => p !== undefined);
  const latestCast = getEpisodeCast(latestEpisode.id);
  const bannerYear = getBannerYear();

  const statCards = [
    {label: "Menções", value: stats.totalMentions, href: "/produtos"},
    {label: "Episódios", value: stats.totalEpisodes, href: "/episodios"},
    { label: "Produtos", value: stats.totalProducts, href: "/produtos" },
    { label: "Pessoas", value: stats.totalPeople, href: "/pessoas" },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="page-title" data-testid="text-page-title">Papo na Arena Radar<span className="text-primary" aria-hidden="true">.</span></h1>
        <p className="page-lead">
          Radar dos produtos e serviços citados no podcast <strong className="font-semibold text-foreground">Papo na Arena</strong>, com <Link href="/pessoas/arthur" className="link-inline text-foreground">Arthur Castro</Link> e <Link href="/pessoas/aiquis" className="link-inline text-foreground">Aíquis Rodrigues</Link>.
          <Link href="/sobre" className="link-cta mt-2 flex text-base">Saiba mais <ArrowRight aria-hidden="true" /></Link>
        </p>
      </div>

      {bannerYear && <RetrospectiveBanner year={bannerYear} />}

      <StatBand
        className="grid-cols-2 lg:grid-cols-4"
        items={statCards.map((stat) => ({
          ...stat,
          onClick: () => posthog.capture("dashboard_stat_card_clicked", { label: stat.label, destination: stat.href }),
        }))}
      />

      <LatestEpisode
        variant="escuro"
        episode={latestEpisode}
        cast={[...latestCast.hosts, ...latestCast.cohosts]}
        mentionCount={latestMentions.length}
        products={latestProducts}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Top 10 Produtos</CardTitle>
            <Link href="/produtos" className="link-cta text-sm" data-testid="link-all-products">
              Ver todos <ArrowRight aria-hidden="true" />
            </Link>
          </CardHeader>
          <CardContent>
            <Suspense fallback={<div style={{ height: 300 }} />}>
              <TopProductsChart data={topProducts} />
            </Suspense>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Menções por Empresa de AI</CardTitle>
          </CardHeader>
          <CardContent>
            <Suspense fallback={<div style={{ height: 224 }} />}>
              <AiCompanyChart data={aiCompanyStats} />
            </Suspense>
            <div className="mt-2 space-y-0.5 text-xs text-muted-foreground">
              <p><span className="company-legend" style={{ "--c": "#d97706" } as React.CSSProperties}>Anthropic:</span> Claude, Claude Code, Claude Design e variantes</p>
              <p><span className="company-legend" style={{ "--c": "#10a37f" } as React.CSSProperties}>OpenAI:</span> ChatGPT, Codex e variantes</p>
              <p><span className="company-legend" style={{ "--c": "#4285F4" } as React.CSSProperties}>Google:</span> Gemini, Google Flow e variantes</p>
              <p><span className="company-legend" style={{ "--c": "#F26207" } as React.CSSProperties}>Replit:</span> Replit, Replit Canvas e variantes</p>
              <p><span className="company-legend" style={{ "--c": "#8B5CF6" } as React.CSSProperties}>Cursor:</span> Cursor e variantes</p>
              <p><span className="company-legend" style={{ "--c": "#0078D4" } as React.CSSProperties}>Microsoft:</span> Copilot, Copilot 365 e variantes</p>
              <p><span className="company-legend" style={{ "--c": "#64748B" } as React.CSSProperties}>xAI:</span> Grok, Grokbot e variantes</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Ascensão dos Top 6 Produtos</CardTitle>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<div style={{ height: 280 }} />}>
            <AscensionChart data={ascensionData} names={topProductNames} />
          </Suspense>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Menções por Episódio</CardTitle>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<div style={{ height: 250 }} />}>
            <TrendChart data={trend} />
          </Suspense>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Participantes por Episódio</CardTitle>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<div style={{ height: 250 }} />}>
            <ParticipantsChart data={participantsTrend} />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}

/** Faixa CTA da retrospectiva do ano: aparece em dezembro e janeiro (getBannerYear). */
function RetrospectiveBanner({ year }: { year: string }) {
  const review = getYearInReview(year)!;
  const topProducts = review.products.filter((p) => p.rank <= 2).map((p) => p.name);
  const topListeners = review.listeners.filter((p) => p.rank === 1).map((p) => p.name);
  const highlights = [
    topProducts.length > 0 && `${joinNames(topProducts)} ${topProducts.length > 1 ? "lideraram" : "liderou"}`,
    topListeners.length > 0 && `${joinNames(topListeners)} ${topListeners.length > 1 ? "foram quem mais mandou" : "foi quem mais mandou"} produto`,
  ].filter(Boolean);
  const track = () => posthog.capture("retrospective_banner_clicked", { year });
  return (
    <section className="flex flex-col gap-5 rounded-lg bg-primary p-6 text-primary-foreground md:flex-row md:items-center md:justify-between md:p-8" data-testid="banner-retrospective">
      <div className="min-w-0 space-y-2">
        <h2 className="text-2xl font-extrabold leading-tight tracking-[-0.03em] md:text-3xl">Retrospectiva {year}.</h2>
        <p className="text-base">
          {review.totals.mentions.toLocaleString("pt-BR")} menções em {review.totals.episodes} episódios.
          {highlights.length > 0 && ` ${highlights.join(", e ")}.`}
        </p>
      </div>
      <Link
        href={retrospectivePath(year)}
        onClick={track}
        className="group inline-flex h-12 w-fit shrink-0 items-center gap-2 rounded-full bg-sidebar px-6 font-semibold text-sidebar-foreground outline-hidden transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-primary"
      >
        Ver a retrospectiva <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
      </Link>
    </section>
  );
}
