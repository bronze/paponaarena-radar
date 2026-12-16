import type { ReactNode } from "react";
import { Link, useParams } from "wouter";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { posthog } from "@/lib/analytics";
import { Button } from "@/components/ui/button";
import { StatBand } from "@/components/stat-band";
import { RankRow, ShareBar, plural } from "@/components/ranking";
import { categoryLabel } from "@/lib/categories";
import { formatLongDate } from "@/lib/dates";
import { getRetrospectiveYears, getYearInReview, retrospectivePath } from "@/lib/retrospective";

const TOP_COUNT = 10;
const SIDE_COUNT = 8;

function Section({ title, lead, children }: { title: string; lead?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-2xl font-extrabold tracking-[-0.03em]">{title}</h2>
        {lead && <p className="mt-1 text-muted-foreground">{lead}</p>}
      </div>
      {children}
    </section>
  );
}

function YearNav({ current }: { current: string }) {
  return (
    <nav className="flex flex-wrap gap-2" aria-label="Retrospectivas por ano">
      {getRetrospectiveYears().map((year) => (
        <Button key={year} asChild variant={year === current ? "default" : "outline"} size="sm">
          <Link href={retrospectivePath(year)} aria-current={year === current ? "page" : undefined}>
            {year}
          </Link>
        </Button>
      ))}
    </nav>
  );
}

export default function RetrospectivePage() {
  const { ano } = useParams<{ ano: string }>();
  const review = getYearInReview(ano);

  if (!review) {
    return (
      <div className="py-12 text-center">
        <p className="text-muted-foreground">Não há retrospectiva para {ano}.</p>
        <Button asChild variant="ghost" className="group mt-4">
          <Link href="/">
            <ArrowLeft className="mr-2 h-4 w-4 transition-transform group-hover:-translate-x-1" aria-hidden="true" /> Voltar
          </Link>
        </Button>
      </div>
    );
  }

  const { year, previousYear, totals, previousTotals, firstEpisode, lastEpisode, products, listeners, hosts, companies, debuts, climbers } = review;
  const compare = (key: keyof typeof totals) =>
    previousTotals && previousYear ? `${previousTotals[key].toLocaleString("pt-BR")} em ${previousYear}` : undefined;
  const productMax = Math.max(1, products[0]?.mentionCount ?? 1);
  const listenerMax = Math.max(1, listeners[0]?.episodeCount ?? 1);
  const companyMax = Math.max(1, companies[0]?.mentions ?? 1);
  const track = (target: string) => posthog.capture("retrospective_link_clicked", { year, target });

  return (
    <div className="space-y-12">
      <div className="space-y-5">
        <div>
          <h1 className="page-title" data-testid="text-page-title">
            Retrospectiva {year}<span className="text-primary" aria-hidden="true">.</span>
          </h1>
          <p className="page-lead">
            O ano do Papo na Arena em produtos da semana: {plural(totals.episodes, "episódio", "episódios")} com produto, do{" "}
            <Link href={`/episodios/${firstEpisode.id}`} className="link-inline text-foreground">#{firstEpisode.id}</Link> ao{" "}
            <Link href={`/episodios/${lastEpisode.id}`} className="link-inline text-foreground">#{lastEpisode.id}</Link> (
            {formatLongDate(lastEpisode.date)}).
          </p>
        </div>
        <YearNav current={year} />
      </div>

      <StatBand
        className="grid-cols-2 lg:grid-cols-4"
        items={[
          { label: "Menções", value: totals.mentions, detail: compare("mentions") },
          { label: "Episódios", value: totals.episodes, detail: compare("episodes") },
          { label: "Produtos", value: totals.products, detail: compare("products") },
          { label: "Pessoas", value: totals.people, detail: compare("people") },
        ]}
      />

      <Section title="Produtos do ano" lead={<>Menções em {year}, somando cada produto com as variantes dele e os combos em que aparece.</>}>
        <ol className="border-t">
          {products.slice(0, TOP_COUNT).map((p) => (
            <RankRow
              key={p.id}
              rank={p.rank}
              title={p.name}
              href={`/produtos/${p.id}`}
              onClick={() => track(`produto:${p.id}`)}
              count={p.mentionCount}
              max={productMax}
            >
              <p className="text-sm text-muted-foreground">
                {categoryLabel(p.category)} · em {plural(p.episodeCount, "episódio", "episódios")}
              </p>
            </RankRow>
          ))}
        </ol>
        <Link href={`/produtos?ano=${year}`} className="link-cta" onClick={() => track("produtos")}>
          Todos os produtos de {year} <ArrowRight aria-hidden="true" />
        </Link>
      </Section>

      <Section
        title="Quem mais mandou produto"
        lead={
          <>
            Em quantos episódios de {year} cada ouvinte mandou produto da semana.
            {hosts.length > 0 && (
              <>
                {" "}Os hosts ficam de fora:{" "}
                {hosts.map((h, i) => (
                  <span key={h.id}>
                    {i > 0 && (i === hosts.length - 1 ? " e " : ", ")}
                    {/* nome como link: no site, negrito em texto corrido é sinal de link */}
                    <Link href={`/pessoas/${h.id}`} className="link-inline text-foreground" onClick={() => track(`host:${h.id}`)}>
                      {h.name}
                    </Link>{" "}
                    mandou em {h.episodeCount}
                  </span>
                ))}
                .
              </>
            )}
          </>
        }
      >
        <ol className="border-t">
          {listeners.slice(0, TOP_COUNT).map((p) => (
            <RankRow
              key={p.id}
              rank={p.rank}
              title={p.name}
              href={`/pessoas/${p.id}`}
              onClick={() => track(`pessoa:${p.id}`)}
              count={p.episodeCount}
              unit={["episódio", "episódios"]}
              max={listenerMax}
            >
              <p className="text-sm text-muted-foreground">{plural(p.mentionCount, "produto enviado", "produtos enviados")}</p>
            </RankRow>
          ))}
        </ol>
        <Link href={`/pessoas?ano=${year}&ordem=episodios`} className="link-cta" onClick={() => track("pessoas")}>
          Todas as pessoas de {year} <ArrowRight aria-hidden="true" />
        </Link>
      </Section>

      {companies.length > 0 && (
        <Section title="Por empresa de IA" lead={<>Menções em {year} somando os produtos de cada empresa.</>}>
          <ul className="border-t">
            {companies.map((c) => (
              <li key={c.company} className="grid grid-cols-[1fr_auto] items-start gap-x-6 gap-y-1 border-b px-2 py-4 sm:grid-cols-[1fr_8rem] sm:px-4">
                <div className="min-w-0">
                  <p className="text-lg font-bold leading-snug tracking-[-0.01em]">{c.company}</p>
                  <p className="text-sm text-muted-foreground">{c.breakdown.map((b) => `${b.name} ${b.mentions}`).join(" · ")}</p>
                </div>
                <div className="space-y-2 pt-1">
                  <p className="text-right text-sm text-muted-foreground">{plural(c.mentions, "menção", "menções")}</p>
                  <div className="hidden sm:block">
                    <ShareBar value={c.mentions} max={companyMax} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {(debuts.length > 0 || climbers.length > 0) && (
        <div className="grid gap-12 lg:grid-cols-2">
          {debuts.length > 0 && (
            <Section title="Estreias" lead={<>{plural(debuts.length, "produto apareceu", "produtos apareceram")} pela primeira vez em {year}. Os mais citados:</>}>
              <ol className="border-t">
                {debuts.slice(0, SIDE_COUNT).map((p) => (
                  <li key={p.id} className="flex items-baseline justify-between gap-4 border-b px-2 py-3 text-sm">
                    <Link href={`/produtos/${p.id}`} className="link-inline" onClick={() => track(`estreia:${p.id}`)}>
                      {p.name}
                    </Link>
                    <span className="shrink-0 text-muted-foreground">{plural(p.mentionCount, "menção", "menções")}</span>
                  </li>
                ))}
              </ol>
            </Section>
          )}
          {climbers.length > 0 && previousYear && (
            <Section title="Quem mais cresceu" lead={<>Produtos que já tinham aparecido e mais ganharam menções em relação a {previousYear}.</>}>
              <ol className="border-t">
                {climbers.map((p) => (
                  <li key={p.id} className="flex items-baseline justify-between gap-4 border-b px-2 py-3 text-sm">
                    <Link href={`/produtos/${p.id}`} className="link-inline" onClick={() => track(`cresceu:${p.id}`)}>
                      {p.name}
                    </Link>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      {p.before} → <span className="text-foreground">{p.after}</span> menções
                    </span>
                  </li>
                ))}
              </ol>
            </Section>
          )}
        </div>
      )}
    </div>
  );
}
