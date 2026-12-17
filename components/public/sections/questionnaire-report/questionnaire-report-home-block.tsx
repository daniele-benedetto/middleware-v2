import { getNarrativeVariantClasses } from "@/components/public/sections/dossier/dossier-variant";
import { HomeFeatureBlock } from "@/components/public/sections/home-feature/home-feature-block";
import { i18n } from "@/lib/i18n/public";
import { cn } from "@/lib/utils";

import type { QuestionnaireReportHomeBlock as QuestionnaireReportHomeBlockData } from "@/components/public/home/home-view-model";
import type { QuestionnaireKeyFigure } from "@/lib/questionnaire-reports/figure-spec";
import type { IssueHomeVariant } from "@/lib/server/modules/issues/schema";

function ReportKeyFigures({
  figures,
  variant,
}: {
  figures: QuestionnaireKeyFigure[];
  variant: IssueHomeVariant;
}) {
  const narrative = getNarrativeVariantClasses(variant);

  return (
    <dl className="grid w-full gap-y-7 md:gap-y-8">
      {figures.map((figure, index) => (
        <div key={`${index}-${figure.value}`} className="flex flex-col-reverse gap-2">
          <dt
            className={cn(
              "font-editorial text-[17px] leading-[1.35] md:text-[18px]",
              narrative.excerpt,
            )}
          >
            {figure.label}
          </dt>
          <dd
            className={cn(
              "font-heading origin-bottom-left text-[clamp(38px,3.8vw,58px)] transition-transform duration-(--motion-base) motion-safe:md:group-hover:scale-[1.17] leading-[0.9] font-black tracking-[-0.04em] whitespace-nowrap tabular-nums",
              narrative.titlePrimary,
            )}
          >
            {figure.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function QuestionnaireReportHomeBlock({
  block,
}: {
  block: QuestionnaireReportHomeBlockData;
}) {
  const report = block.questionnaireReport;
  const text = i18n.public.questionnaireReport;

  return (
    <HomeFeatureBlock
      titleId={`questionnaire-report-title-${block.id}`}
      variant={report.homeVariant}
      meta={[text.results, text.analysis, text.readingMinutes(report.readingMinutes)]}
      title={report.title}
      titleStyled={report.titleStyled}
      lede={report.lede}
      dataAttributes={{ "data-questionnaire-report-id": report.id }}
      link={{
        href: report.href,
        analytics: {
          contentType: "questionnaire_report",
          slug: report.questionnaireSlug,
          source: "issue_questionnaire_report",
          position: "questionnaire_report",
        },
      }}
      panel={
        report.keyFigures.length > 0
          ? {
              fit: "top",
              content: (
                <ReportKeyFigures figures={report.keyFigures} variant={report.homeVariant} />
              ),
            }
          : null
      }
    />
  );
}
