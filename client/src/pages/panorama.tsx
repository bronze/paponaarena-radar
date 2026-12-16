import { useState, type ReactNode } from "react";
import { getPanorama, type BumpSeries, type QuarterPace, type YearStats } from "@/lib/panorama";
import { RetrospectiveNav } from "@/components/retrospective-nav";

const fmt = (n: number, digits = 0) => n.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });

function change(current: number, previous: number | undefined) {
  if (!previous) return undefined;
  const pct = Math.round((current / previous - 1) * 100);
  return `${pct > 0 ? "+" : ""}${pct}%`;
}

function Section({ title, lead, children }: { title: string; lead?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-2xl font-extrabold tracking-[-0.03em]">{title}</h2>
        {lead && <p className="mt-1 max-w-3xl text-muted-foreground">{lead}</p>}
      </div>
      {children}
    </section>
  );
}

/** Um painel por métrica: uma barra por ano, com a variação em relação ao ano anterior. */
function MetricPanel({ label, rows, value, digits = 0 }: { label: string; rows: YearStats[]; value: (r: YearStats) => number; digits?: number }) {
  const max = Math.max(...rows.map(value));
  return (
    <div className="bg-background px-6 py-6">
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
      <ul className="mt-4 space-y-3">
        {rows.map((r, i) => {
          const v = value(r);
          const delta = change(v, i > 0 ? value(rows[i - 1]) : undefined);
          return (
            <li key={r.year} className="grid grid-cols-[2.75rem_1fr] items-center gap-3">
              <span className="text-sm tabular-nums text-muted-foreground">{r.year}</span>
              <div className="space-y-1">
                <p className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="text-lg font-extrabold tabular-nums tracking-[-0.02em]">{fmt(v, digits)}</span>
                  {delta && <span className="tabular-nums text-muted-foreground">{delta}</span>}
                </p>
                <div className="h-1.5 overflow-hidden rounded-full bg-highlight" aria-hidden="true">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(2, (v / max) * 100)}%` }} />
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Pessoas de cada ano divididas entre estreantes e quem já tinha mandado antes. */
function PeopleSplit({ rows }: { rows: YearStats[] }) {
  const max = Math.max(...rows.map((r) => r.people));
  return (
    <div className="space-y-4">
      <ul className="space-y-4">
        {rows.map((r, i) => (
          <li key={r.year} className="grid grid-cols-[2.75rem_1fr] items-center gap-3">
            <span className="text-sm tabular-nums text-muted-foreground">{r.year}</span>
            <div className="space-y-1.5">
              <div className="flex h-6 overflow-hidden rounded-md" style={{ width: `${(r.people / max) * 100}%` }} aria-hidden="true">
                <div className="bg-foreground" style={{ width: `${(r.returningPeople / r.people) * 100}%` }} />
                <div className="bg-primary" style={{ width: `${(r.newPeople / r.people) * 100}%` }} />
              </div>
              <p className="text-sm text-muted-foreground">
                {/* no primeiro ano não há de onde voltar: só o total */}
                {i === 0
                  ? `${fmt(r.people)} pessoas mandaram produto`
                  : `${fmt(r.people)} pessoas: ${fmt(r.returningPeople)} voltaram e ${fmt(r.newPeople)} mandaram pela primeira vez`}
              </p>
            </div>
          </li>
        ))}
      </ul>
      <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded-sm bg-foreground" aria-hidden="true" /> Já tinham mandado</span>
        <span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded-sm bg-primary" aria-hidden="true" /> Primeira vez</span>
      </p>
    </div>
  );
}

/** Menções por episódio em cada trimestre: mostra o ritmo, sem depender de quantos episódios teve. */
function QuarterBars({ quarters, title, value, unit }: { quarters: QuarterPace[]; title: string; value: (q: QuarterPace) => number; unit: string }) {
  const max = Math.max(...quarters.map(value));
  return (
    <div className="space-y-3">
      <h3 className="text-lg font-bold tracking-[-0.01em]">{title}</h3>
      <div className="grid grid-flow-col auto-cols-fr items-end gap-1 sm:gap-2" style={{ height: 220 }}>
        {quarters.map((q) => (
        <div key={q.label} className="flex h-full flex-col justify-end gap-1.5 text-center" title={`${q.label}: ${fmt(value(q), 1)} ${unit} por episódio em ${q.episodes} episódios`}>
          <span className="text-xs tabular-nums text-muted-foreground">{fmt(value(q), 0)}</span>
          <div
            className="rounded-t-md bg-primary"
            style={{ height: `${(value(q) / max) * 160}px` }}
            aria-hidden="true"
          />
          <span className="text-[11px] leading-tight text-muted-foreground">{q.label}</span>
        </div>
        ))}
      </div>
    </div>
  );
}

/** Cores das séries que aparecem em mais de um ano (as que formam linha); as de um ano só ficam em cinza. */
const SERIES_COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-6))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-7))",
  "hsl(var(--chart-8))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-5))",
];
const SINGLE_COLOR = "hsl(var(--neutral-200))";

const ROW = 46;
const NODE_R = 16;

/**
 * Gráfico de posições (bump chart) no estilo do State of JS: uma coluna por ano, posição 1 a N
 * de cima para baixo, curvas suaves ligando os anos e o valor dentro de cada nó.
 * Quem entra no top começa com um toco de linha; quem sai termina com outro. Sem faixa "fora do top".
 */
function BumpChart({ series, years, unit }: { series: BumpSeries[]; years: string[]; unit: string }) {
  const labelW = 230;
  const colGap = 250;
  const stub = colGap * 0.26;
  const width = labelW * 2 + colGap * (years.length - 1);
  const top = 64;
  const rows = Math.max(...series.flatMap((s) => Object.values(s.ranks).filter((r): r is number => r !== undefined)));
  const height = top + rows * ROW + 34;
  const x = (i: number) => labelW + i * colGap;
  const y = (rank: number) => top + (rank - 0.5) * ROW;
  const firstX = labelW - stub;
  const lastX = width - labelW + stub;

  // cor por continuidade: só quem aparece em 2+ anos ganha cor própria
  let colorIndex = 0;
  const colorOf = new Map(
    series.map((s) => {
      const multi = years.filter((yr) => s.ranks[yr] !== undefined).length > 1;
      return [s.id, multi ? SERIES_COLORS[colorIndex++ % SERIES_COLORS.length] : SINGLE_COLOR];
    }),
  );
  // Linha em foco (mouse, toque ou teclado): fica por cima, mais grossa, e as outras apagam
  const [active, setActive] = useState<string>();
  // ordem de desenho: cinzas, depois coloridas, e a linha em foco por último
  const layer = (s: BumpSeries) => (s.id === active ? 2 : colorOf.get(s.id) !== SINGLE_COLOR ? 1 : 0);
  const ordered = [...series].sort((a, b) => layer(a) - layer(b));
  const summary = (s: BumpSeries) =>
    `${s.name}: ${years.map((yr) => `${yr} ${s.ranks[yr] ? `${s.ranks[yr]}º, ${s.values[yr]} ${unit}` : "fora do top"}`).join("; ")}`;
  const activeSeries = series.find((s) => s.id === active);

  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="bump min-w-[680px]" role="img" aria-label="Posições no top por ano">
        {years.map((year, i) => (
          <g key={year} className="fill-muted-foreground text-[13px]">
            <text x={x(i)} y={16} textAnchor="middle">{year}</text>
            <text x={x(i)} y={height - 8} textAnchor="middle">{year}</text>
            <line x1={x(i)} x2={x(i)} y1={26} y2={height - 26} className="stroke-neutral-300" strokeDasharray="1 4" />
          </g>
        ))}

        {ordered.map((s) => {
          const color = colorOf.get(s.id)!;
          const present = years.map((yr, i) => ({ yr, i, rank: s.ranks[yr] })).filter((p): p is { yr: string; i: number; rank: number } => p.rank !== undefined);
          const firstP = present[0];
          const lastP = present[present.length - 1];
          // caminho: toco de entrada, curvas entre anos seguidos, toco de saída (lacunas viram trechos separados)
          const parts: string[] = [];
          let d = `M ${firstP.i === 0 ? firstX : x(firstP.i) - stub} ${y(firstP.rank)} L ${x(firstP.i)} ${y(firstP.rank)}`;
          for (let k = 1; k < present.length; k++) {
            const a = present[k - 1];
            const b = present[k];
            if (b.i === a.i + 1) {
              const mid = (x(a.i) + x(b.i)) / 2;
              d += ` C ${mid} ${y(a.rank)}, ${mid} ${y(b.rank)}, ${x(b.i)} ${y(b.rank)}`;
            } else {
              parts.push(`${d} L ${x(a.i) + stub} ${y(a.rank)}`);
              d = `M ${x(b.i) - stub} ${y(b.rank)} L ${x(b.i)} ${y(b.rank)}`;
            }
          }
          parts.push(`${d} L ${lastP.i === years.length - 1 ? lastX : x(lastP.i) + stub} ${y(lastP.rank)}`);
          const isActive = s.id === active;
          const dimmed = active !== undefined && !isActive;
          // cinza em foco vira cinza escuro, para a linha se destacar como as coloridas
          const stroke = color === SINGLE_COLOR && isActive ? "hsl(var(--neutral-500))" : color;
          const textColor = color === SINGLE_COLOR && !isActive ? "hsl(var(--muted-foreground))" : stroke;

          return (
            <g
              key={s.id}
              className="bump-series cursor-pointer outline-hidden"
              style={{ opacity: dimmed ? 0.22 : 1 }}
              tabIndex={0}
              aria-label={summary(s)}
              onMouseEnter={() => setActive(s.id)}
              onMouseLeave={() => setActive(undefined)}
              onFocus={() => setActive(s.id)}
              onBlur={() => setActive(undefined)}
              onClick={() => setActive(isActive ? undefined : s.id)}
            >
              {/* área de toque larga e invisível ao longo da linha */}
              {parts.map((path, k) => (
                <path key={`hit-${k}`} d={path} fill="none" stroke="transparent" strokeWidth={22} strokeLinecap="round" />
              ))}
              {parts.map((path, k) => (
                <path key={k} d={path} fill="none" stroke={stroke} strokeWidth={isActive ? 10 : color === SINGLE_COLOR ? 4 : 6} strokeLinecap="round" className="transition-[stroke-width] duration-150" />
              ))}
              {/* linhas apagadas perdem os círculos, como na referência */}
              {!dimmed &&
                present.map((p) => (
                  <g key={p.yr}>
                    <circle cx={x(p.i)} cy={y(p.rank)} r={isActive ? NODE_R + 2 : NODE_R} fill="hsl(var(--background))" stroke={color === SINGLE_COLOR && !isActive ? "hsl(var(--neutral-300))" : stroke} strokeWidth={isActive ? 4 : 3} />
                    <text x={x(p.i)} y={y(p.rank) + 4} textAnchor="middle" className="fill-foreground text-[12px] font-semibold tabular-nums">
                      {s.values[p.yr]}
                    </text>
                  </g>
                ))}
              {firstP.i === 0 && (
                <text x={firstX - 10} y={y(firstP.rank) + 4} textAnchor="end" fill={textColor} className="text-[13px] font-semibold">
                  {s.name}
                </text>
              )}
              {lastP.i === years.length - 1 && (
                <text x={lastX + 10} y={y(lastP.rank) + 4} fill={textColor} className="text-[13px] font-semibold">
                  {s.name}
                </text>
              )}
            </g>
          );
        })}

        {/* nomes de quem só aparece nos anos do meio: por último, para nenhuma curva passar por cima */}
        {series.map((s) => {
          const present = years.map((yr, i) => ({ i, rank: s.ranks[yr] })).filter((p): p is { i: number; rank: number } => p.rank !== undefined);
          const firstP = present[0];
          if (firstP.i === 0 || present[present.length - 1].i === years.length - 1) return null;
          const color = colorOf.get(s.id)!;
          return (
            <text
              key={s.id}
              x={x(firstP.i) - stub - 6}
              y={y(firstP.rank) + 4}
              textAnchor="end"
              fill={color === SINGLE_COLOR ? "hsl(var(--muted-foreground))" : color}
              style={{ opacity: active !== undefined && active !== s.id ? 0.22 : 1 }}
              className="bump-halo pointer-events-none text-[11px] font-semibold"
            >
              {s.name}
            </text>
          );
        })}

        {/* etiqueta da linha em foco, acima do primeiro círculo dela */}
        {activeSeries && <BumpTooltip series={activeSeries} years={years} x={x} y={y} color={colorOf.get(activeSeries.id)!} />}
      </svg>
    </div>
  );
}

function BumpTooltip({ series, years, x, y, color }: { series: BumpSeries; years: string[]; x: (i: number) => number; y: (rank: number) => number; color: string }) {
  const i = years.findIndex((yr) => series.ranks[yr] !== undefined);
  const path = years.filter((yr) => series.ranks[yr] !== undefined).map((yr) => `${series.ranks[yr]}º`).join(" → ");
  const text = `${series.name}  ${path}`;
  const w = text.length * 7.4 + 34;
  const cx = x(i);
  const top = Math.max(2, y(series.ranks[years[i]]!) - NODE_R - 40);
  return (
    <g className="pointer-events-none">
      <rect x={cx - w / 2} y={top} width={w} height={28} rx={6} fill="hsl(var(--foreground))" />
      <rect x={cx - w / 2 + 10} y={top + 9} width={10} height={10} rx={2} fill={color === SINGLE_COLOR ? "hsl(var(--neutral-400))" : color} />
      <text x={cx - w / 2 + 26} y={top + 18.5} className="text-[13px] font-semibold" fill="hsl(var(--background))">
        {series.name}
        <tspan dx={8} fill="hsl(var(--neutral-400))" className="font-normal">{path}</tspan>
      </text>
    </g>
  );
}

export default function PanoramaPage() {
  const g = getPanorama();
  const rows = g.yearly;
  const latest = rows[rows.length - 1];

  return (
    <div className="space-y-14">
      <div>
        <h1 className="page-title" data-testid="text-page-title">
          Panorama {g.years[0]}–{latest.year}<span className="text-primary" aria-hidden="true">.</span>
        </h1>
        <p className="page-lead max-w-3xl">Os produtos da semana de {g.years[0]} a {latest.year} lado a lado: o que cresceu, o que caiu e quem trocou de lugar no top.</p>
        {/* ressalva em linha própria e menor: explica por que 2024 parte do zero */}
        <p className="mt-1 text-sm text-muted-foreground">
          Os dados do Radar começam no episódio #{g.firstEpisodeId}, em janeiro de {g.years[0]}.
        </p>
        <div className="mt-5">
          <RetrospectiveNav />
        </div>
      </div>

      <Section title="Ano a ano" lead="Totais de cada ano e a variação em relação ao ano anterior.">
        <div className="grid gap-px border-y bg-border sm:grid-cols-2 lg:grid-cols-4">
          <MetricPanel label="Menções" rows={rows} value={(r) => r.mentions} />
          <MetricPanel label="Episódios" rows={rows} value={(r) => r.episodes} />
          <MetricPanel label="Produtos" rows={rows} value={(r) => r.products} />
          <MetricPanel label="Pessoas" rows={rows} value={(r) => r.people} />
        </div>
        <div className="grid gap-px border-y bg-border sm:grid-cols-2">
          <MetricPanel label="Menções por episódio" rows={rows} value={(r) => r.mentionsPerEpisode} digits={1} />
          <MetricPanel label="Pessoas por episódio" rows={rows} value={(r) => r.peoplePerEpisode} digits={1} />
        </div>
      </Section>

      <Section
        title="Quem chegou e quem voltou"
        lead={<>Em {g.years[0]} todo mundo conta como primeira vez, porque os dados começam ali.</>}
      >
        <PeopleSplit rows={rows} />
      </Section>

      <Section title="Ritmo por trimestre" lead="Média por episódio em cada trimestre: quantas menções e quantas pessoas diferentes mandaram produto. Mostra quando a curva virou e como está o ritmo agora.">
        <div className="grid gap-10 lg:grid-cols-2">
          <QuarterBars quarters={g.quarters} title="Menções por episódio" value={(q) => q.mentionsPerEpisode} unit="menções" />
          <QuarterBars quarters={g.quarters} title="Pessoas por episódio" value={(q) => q.peoplePerEpisode} unit="pessoas" />
        </div>
      </Section>

      <Section
        title="Sobe e desce dos produtos"
        lead={<>Posição no top {g.topN} de cada ano, com o número de menções dentro de cada círculo. Ganham cor os produtos que ficaram no top em mais de um ano.</>}
      >
        <BumpChart series={g.products} years={g.years} unit="menções" />
      </Section>

      <Section
        title="Sobe e desce de quem mais manda"
        lead={<>Ouvintes no top {g.topN} de cada ano, com o número de episódios em que mandaram produto dentro de cada círculo (sem os hosts). Ganham cor os que ficaram no top em mais de um ano.</>}
      >
        <BumpChart series={g.listeners} years={g.years} unit="episódios" />
      </Section>
    </div>
  );
}
