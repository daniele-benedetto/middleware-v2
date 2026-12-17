import { PublicMetaRail, PublicPageHero } from "@/components/public/compounds";
import { publicContentClassName } from "@/components/public/primitives";
import { QuestionnaireReportBody } from "@/components/public/sections/questionnaire-report/questionnaire-report-body";
import { i18n } from "@/lib/i18n/public";
import { formatIssueMonthYearLong } from "@/lib/public/format/issue";

import type { PublicQuestionnaireReportDto } from "@/lib/server/modules/questionnaire-reports/dto/public";
import type { CSSProperties, ReactNode } from "react";

type PublicQuestionnaireReportPageProps = {
  report: PublicQuestionnaireReportDto;
  banner?: ReactNode;
  showUnavailableFigures?: boolean;
};

function ReportMetaRail({ report }: { report: PublicQuestionnaireReportDto }) {
  const text = i18n.public.questionnaireReport;
  const items = [
    { key: "kind", label: `${text.results} · ${text.analysis}` },
    { key: "questionnaire", label: text.source(report.questionnaireTitle) },
    { key: "reading-time", label: text.readingMinutes(report.readingMinutes) },
    report.publishedAt
      ? {
          key: "date",
          label: formatIssueMonthYearLong(report.publishedAt),
          dateTime: report.publishedAt,
        }
      : null,
  ].filter((item) => item !== null);
  return <PublicMetaRail items={items} />;
}

export function PublicQuestionnaireReportPage({
  report,
  banner,
  showUnavailableFigures = false,
}: PublicQuestionnaireReportPageProps) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex flex-1 flex-col bg-background font-heading text-foreground focus:outline-none"
    >
      {banner}
      <article>
        <PublicPageHero
          as="header"
          title={report.title}
          titleStyled={report.titleStyled}
          backgroundPictogramSrc="/brand/middleware-icon-questionnaire-red.png"
          description={report.lede ?? undefined}
          meta={<ReportMetaRail report={report} />}
        />
        <div
          className="pt-10 pb-20 sm:pt-14 sm:pb-28 lg:pt-16 lg:pb-32"
          data-page-reveal="body"
          style={{ "--page-reveal-delay": "620ms" } as CSSProperties}
        >
          <div className={`${publicContentClassName} flex justify-center`}>
            <div className="w-full max-w-3xl">
              <QuestionnaireReportBody
                contentRich={report.contentRich}
                figures={report.figures}
                showUnavailable={showUnavailableFigures}
              />
            </div>
          </div>
        </div>
      </article>
    </main>
  );
}
