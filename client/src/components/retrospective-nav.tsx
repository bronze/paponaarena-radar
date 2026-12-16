import { Link } from "wouter";
import { ArrowRight } from "lucide-react";
import { posthog } from "@/lib/analytics";
import { Button } from "@/components/ui/button";
import { GROWTH_PATH } from "@/lib/growth";
import { getRetrospectiveYears, retrospectivePath } from "@/lib/retrospective";

/**
 * Navegação entre as retrospectivas, igual em todas elas: botões dos anos (o ano atual em destaque)
 * e, separado por uma divisória, o link para o crescimento ano a ano. O crescimento é um link de texto,
 * não mais um botão, para não parecer outro ano. Na própria página de crescimento ele não aparece.
 */
export function RetrospectiveNav({ current }: { current?: string }) {
  const onGrowth = current === undefined;
  return (
    <nav className="flex flex-wrap items-center gap-x-5 gap-y-3" aria-label="Retrospectivas">
      {onGrowth && <span className="text-sm text-muted-foreground">Retrospectiva de cada ano</span>}
      <div className="flex flex-wrap gap-2">
        {getRetrospectiveYears().map((year) => (
          <Button key={year} asChild variant={year === current ? "default" : "outline"} size="sm">
            <Link
              href={retrospectivePath(year)}
              aria-current={year === current ? "page" : undefined}
              onClick={() => posthog.capture("retrospective_nav_clicked", { from: current ?? "crescimento", to: year })}
            >
              {year}
            </Link>
          </Button>
        ))}
      </div>
      {!onGrowth && (
        <>
          <span className="hidden h-6 w-px bg-border sm:block" aria-hidden="true" />
          <Link
            href={GROWTH_PATH}
            className="link-cta"
            onClick={() => posthog.capture("retrospective_nav_clicked", { from: current, to: "crescimento" })}
          >
            Crescimento ano a ano <ArrowRight aria-hidden="true" />
          </Link>
        </>
      )}
    </nav>
  );
}
