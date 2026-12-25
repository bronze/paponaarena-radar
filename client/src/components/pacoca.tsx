import { useId, useState } from "react";
import { playBite } from "@/lib/bite-sound";

/** Cada clique acrescenta uma mordida; na última não sobra paçoca. */
const BITES = [
  [[98, 24, 20], [84, 14, 13], [104, 44, 13]],
  [[24, 26, 21], [42, 14, 14], [16, 48, 14]],
  [[62, 34, 24], [88, 56, 20], [40, 56, 17]],
];
const LAST = BITES.length + 1;

/** Farelos que caem a cada mordida: x, y, raio e desvio horizontal da queda. */
const CRUMBS = [
  [34, 50, 2.5, -10],
  [48, 40, 1.8, -5],
  [60, 52, 3, 3],
  [72, 42, 2, 7],
  [84, 54, 2.6, 12],
  [66, 34, 1.6, -3],
];

/** Pedacinhos de amendoim na massa. */
const SPECKS = [
  [30, 62, 2], [44, 78, 2.6], [58, 60, 1.8], [70, 86, 2.4], [82, 66, 2.2], [92, 82, 1.7],
  [36, 94, 1.8], [54, 100, 2.2], [78, 102, 1.8], [46, 30, 1.8], [64, 36, 2.2], [78, 28, 1.6],
];

// Tons de amendoim tirados da escala âmbar, misturada com branco
const tone = (scale: number, percent: number) => `color-mix(in srgb, hsl(var(--amber-${scale})) ${percent}%, white)`;
const SIDE = tone(700, 52);
const TOP = tone(700, 34);
const SPECK = tone(800, 72);

/** Easter egg da página da Paçoquita: uma paçoca que dá para comer. */
export function Pacoca() {
  const maskId = useId();
  const [bites, setBites] = useState(0);
  const eaten = bites === LAST;

  return (
    <div className="flex w-32 shrink-0 flex-col items-center sm:w-44">
      <button
        type="button"
        onClick={() => {
          if (!eaten) playBite();
          setBites(eaten ? 0 : bites + 1);
        }}
        aria-label={eaten ? "Pegar outra paçoca" : "Morder a paçoca"}
        className="cursor-pointer rounded-lg outline-hidden transition-transform focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-safe:hover:-rotate-3 motion-safe:active:scale-95"
        data-testid="button-pacoca"
      >
        <svg viewBox="0 0 120 124" className="h-28 w-auto sm:h-32" aria-hidden="true">
          <mask id={maskId}>
            <rect width="120" height="124" fill="white" />
            {BITES.slice(0, bites).flat().map(([x, y, r]) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="black" />
            ))}
          </mask>
          {!eaten && (
            <g mask={`url(#${maskId})`}>
              <path d="M18 32v66c0 9 19 16 42 16s42-7 42-16V32z" fill={SIDE} />
              <ellipse cx="60" cy="32" rx="42" ry="16" fill={TOP} />
              {SPECKS.map(([x, y, r]) => (
                <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={SPECK} />
              ))}
            </g>
          )}
          {eaten &&
            CRUMBS.map(([x, , r, drift]) => (
              <circle key={x} cx={x + drift} cy={114 - r} r={r} fill={SIDE} />
            ))}
          {bites > 0 && (
            <g key={bites}>
              {CRUMBS.map(([x, y, r, drift]) => (
                <circle
                  key={x}
                  cx={x}
                  cy={y}
                  r={r}
                  fill={SPECK}
                  className="pacoca-crumb"
                  style={{ "--drift": `${drift}px` } as React.CSSProperties}
                />
              ))}
            </g>
          )}
        </svg>
      </button>
      <p className="mt-1 min-h-4 text-center text-xs text-muted-foreground" aria-live="polite">
        {eaten && "Só sobrou migalha."}
      </p>
    </div>
  );
}
