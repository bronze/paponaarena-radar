import { Link } from "wouter";
import { ArrowRight } from "lucide-react";
import { posthog } from "@/lib/analytics";
import { Button } from "@/components/ui/button";
import { PANORAMA_PATH } from "@/lib/panorama";
import { getRetrospectiveYears, retrospectivePath } from "@/lib/retrospective";

/**
 * Navegação entre as retrospectivas, igual em todas elas: botões dos anos (o ano atual em destaque)
 * e, separado por uma divisória, o link para o panorama de todos os anos. O panorama é um link de texto,
 * não mais um botão, para não parecer outro ano. Na própria página do panorama ele não aparece.
 */
export function RetrospectiveNav({ current }: { current?: string }) {
  const onPanorama = current === undefined;
  return (
    <nav className="flex flex-wrap items-center gap-x-5 gap-y-3" aria-label="Retrospectivas">
      {onPanorama && <span className="text-sm text-muted-foreground">Retrospectiva de cada ano</span>}
      <div className="flex flex-wrap gap-2">
        {getRetrospectiveYears().map((year) => (
          <Button key={year} asChild variant={year === current ? "default" : "outline"} size="sm">
            <Link
              href={retrospectivePath(year)}
              aria-current={year === current ? "page" : undefined}
              onClick={() => posthog.capture("retrospective_nav_clicked", { from: current ?? "panorama", to: year })}
            >
              {year}
            </Link>
          </Button>
        ))}
      </div>
      {!onPanorama && (
        <>
          <span className="hidden h-6 w-px bg-border sm:block" aria-hidden="true" />
          <Link
            href={PANORAMA_PATH}
            className="link-cta"
            onClick={() => posthog.capture("retrospective_nav_clicked", { from: current, to: "panorama" })}
          >
            Panorama de todos os anos <ArrowRight aria-hidden="true" />
          </Link>
        </>
      )}
    </nav>
  );
}
