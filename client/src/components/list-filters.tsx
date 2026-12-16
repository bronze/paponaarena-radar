import { useSearchParams } from "wouter";
import { Button } from "@/components/ui/button";
import { getYears } from "@/lib/data-utils";

export type SortMode = "mentions" | "episodes" | "alpha";

/** Nomes no endereço (?ordem=episodios), em português; "mentions" é o padrão e não aparece. */
const SORT_PARAM: Record<SortMode, string | null> = { mentions: null, episodes: "episodios", alpha: "az" };

/**
 * Ano e ordenação das listas de produtos e pessoas, guardados no endereço
 * (/produtos?ano=2026&ordem=episodios) para o link poder ser compartilhado.
 */
export function useListFilters() {
  const [params, setParams] = useSearchParams();
  const rawYear = params.get("ano");
  const year = rawYear && getYears().includes(rawYear) ? rawYear : undefined;
  const rawSort = params.get("ordem");
  const sortMode = (Object.keys(SORT_PARAM) as SortMode[]).find((m) => SORT_PARAM[m] === rawSort) ?? "mentions";

  const update = (key: "ano" | "ordem", value: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );

  return {
    year,
    sortMode,
    setYear: (y: string | undefined) => update("ano", y ?? null),
    setSortMode: (m: SortMode) => update("ordem", SORT_PARAM[m]),
  };
}

/** Botões "Todos · 2026 · 2025 · 2024", no mesmo formato do filtro de ano dos episódios. */
export function YearButtons({ value, onChange }: { value: string | undefined; onChange: (year: string | undefined) => void }) {
  const options: [string | undefined, string][] = [[undefined, "Todos"], ...getYears().map((y): [string, string] => [y, y])];
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por ano">
      {options.map(([year, label]) => (
        <Button
          key={label}
          variant={value === year ? "default" : "outline"}
          size="sm"
          aria-pressed={value === year}
          onClick={() => onChange(year)}
          data-testid={`button-year-${label.toLowerCase()}`}
        >
          {label}
        </Button>
      ))}
    </div>
  );
}
