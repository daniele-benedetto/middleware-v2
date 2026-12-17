import { ArrowRight } from "lucide-react";

import { courseVariantClasses } from "@/components/public/course-variant";
import { publicContentClassName, publicTypography } from "@/components/public/primitives";
import { StyledTitle } from "@/components/public/styled-title";
import { TrackedPublicLink } from "@/components/public/tracked-public-link";
import { i18n } from "@/lib/i18n/public";
import { publicAnalyticsEvents } from "@/lib/public/analytics";
import { cn } from "@/lib/utils";

import type { PublicQuestionnaireReportTeaserDto } from "@/lib/server/modules/questionnaire-reports/dto/public";
import type { QuestionnaireHomeVariant } from "@/lib/server/modules/questionnaires/schema";

const ctaClasses: Record<QuestionnaireHomeVariant, string> = {
  default: "bg-foreground text-background focus-visible:outline-accent md:hover:bg-accent",
  red: "bg-foreground text-background focus-visible:outline-foreground md:hover:bg-background md:hover:text-foreground",
  black:
    "bg-accent text-background focus-visible:outline-accent md:hover:bg-background md:hover:text-foreground",
};

const markerClasses: Record<QuestionnaireHomeVariant, string> = {
  default: "bg-accent",
  red: "bg-foreground",
  black: "bg-accent",
};

const figureValueClasses: Record<QuestionnaireHomeVariant, string> = {
  default: "text-accent",
  red: "text-foreground",
  black: "text-accent",
};

const figureBorderClasses: Record<QuestionnaireHomeVariant, string> = {
  default: "border-foreground",
  red: "border-cream-border-muted",
  black: "border-dark-border",
};

export function QuestionnaireReportHomeBlock({
  blockId,
  report,
}: {
  blockId: string;
  report: PublicQuestionnaireReportTeaserDto;
}) {
  const variant = courseVariantClasses[report.homeVariant];
  const text = i18n.public.questionnaireReport;
  const titleId = `questionnaire-report-title-${blockId}`;
  const meta = [text.results, text.analysis, text.readingMinutes(report.readingMinutes)];

  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        "my-10 scroll-mt-[var(--public-issue-anchor-offset)] md:my-12",
        variant.surface,
      )}
      data-questionnaire-report-id={report.id}
    >
      <div className={cn(publicContentClassName, "py-10 md:py-12")}>
        <ul
          className={cn(
            "flex flex-wrap items-center gap-x-4 gap-y-2",
            publicTypography.smallKicker,
            variant.title,
          )}
        >
          {meta.map((item, index) => (
            <li key={item} className="flex items-center gap-4">
              {index > 0 ? (
                <span
                  aria-hidden
                  className={cn("size-1.5 shrink-0", markerClasses[report.homeVariant])}
                />
              ) : null}
              {item}
            </li>
          ))}
        </ul>
        <h2
          id={titleId}
          className={cn(
            publicTypography.featureArticleTitle,
            "mt-5 pb-[0.08em] text-balance md:mt-6 md:w-3/4",
            variant.title,
          )}
        >
          <StyledTitle
            title={report.title}
            titleStyled={report.titleStyled}
            primaryClassName={variant.titlePrimary}
          />
        </h2>
        {report.lede ? (
          <p
            className={cn(
              publicTypography.dossierDescription,
              "mt-6 md:mt-8 md:w-3/4",
              variant.description,
            )}
          >
            {report.lede}
          </p>
        ) : null}
        {report.keyFigures.length > 0 ? (
          <dl
            className={cn(
              "mt-8 grid border-t md:mt-10 md:grid-cols-3",
              figureBorderClasses[report.homeVariant],
            )}
          >
            {report.keyFigures.map((figure, index) => (
              <div
                key={`${figure.value}-${index}`}
                className={cn(
                  "flex items-baseline gap-4 border-b py-4 md:block md:border-b-0 md:py-6",
                  figureBorderClasses[report.homeVariant],
                  index > 0 && "md:border-l md:pl-6",
                  index < report.keyFigures.length - 1 && "md:pr-6",
                )}
              >
                <dt
                  className={cn(
                    "shrink-0 font-heading text-[clamp(40px,4.6vw,64px)] leading-[0.9] font-black tracking-[-0.04em] whitespace-nowrap tabular-nums",
                    figureValueClasses[report.homeVariant],
                  )}
                >
                  {figure.value}
                </dt>
                <dd
                  className={cn(
                    "font-editorial text-[17px] leading-[1.35] md:mt-3 md:text-[18px]",
                    variant.description,
                  )}
                >
                  {figure.label}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
        <div className="mt-8 md:mt-10">
          <TrackedPublicLink
            href={report.href}
            analyticsEventName={publicAnalyticsEvents.contentCardClick}
            analyticsEventData={{
              content_type: "questionnaire_report",
              slug: report.href,
              source: "issue_questionnaire_report",
              position: "questionnaire_report",
            }}
            className={cn(
              "group/cta flex min-h-12 w-full items-center justify-between gap-3 px-5 py-3 font-heading text-xs font-extrabold tracking-[0.1em] uppercase transition-colors duration-(--motion-fast) focus-visible:outline-3 focus-visible:outline-offset-4 sm:inline-flex sm:w-auto sm:justify-start sm:text-[13px]",
              ctaClasses[report.homeVariant],
            )}
          >
            {text.cta}
            <ArrowRight
              className="size-4 shrink-0 transition-transform duration-(--motion-base) motion-safe:md:group-hover/cta:translate-x-1"
              aria-hidden
            />
          </TrackedPublicLink>
        </div>
      </div>
    </section>
  );
}
