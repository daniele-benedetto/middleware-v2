import { PublicRichText } from "@/components/public/rich-text";
import {
  parseQuestionnaireFigureSpec,
  parseQuestionnaireKeyFigure,
  QUESTIONNAIRE_FIGURE_NODE_TYPE,
  QUESTIONNAIRE_KEY_FIGURE_NODE_TYPE,
} from "@/lib/questionnaire-reports/figure-spec";
import { cn } from "@/lib/utils";

import { QuestionnaireReportFigure } from "./questionnaire-report-figure";
import { ReportKeyFigure } from "./report-matrix-charts";

import type { PublicRichTextCustomBlock } from "@/components/public/rich-text/public-rich-text";
import type { QuestionnaireResolvedFigure } from "@/lib/server/modules/questionnaire-reports/dto/figure-data";

type QuestionnaireReportBodyProps = {
  contentRich: unknown;
  figures: Record<string, QuestionnaireResolvedFigure>;
  showUnavailable?: boolean;
};

const reportTextClassName = cn(
  "[&>h2]:border-t [&>h2]:border-foreground [&>h2]:pt-6 [&>h2:not(:first-child)]:mt-24",
  "[&>h2]:text-[clamp(30px,3.4vw,48px)] [&>h2]:leading-[0.98] [&>h2]:tracking-[-0.035em]",
  "[&>h2+*]:mt-6",
);

const reportBlockSpacingClassName =
  "my-16 md:my-24 [*:has(>h2:last-child)+&]:mt-10 md:[*:has(>h2:last-child)+&]:mt-12";

function renderReportBlock(
  block: PublicRichTextCustomBlock,
  key: string,
  { figures, showUnavailable }: Omit<QuestionnaireReportBodyProps, "contentRich">,
) {
  if (block.type === QUESTIONNAIRE_KEY_FIGURE_NODE_TYPE) {
    const keyFigure = parseQuestionnaireKeyFigure(block.attrs);
    return keyFigure ? (
      <div key={key} className={reportBlockSpacingClassName}>
        <ReportKeyFigure value={keyFigure.value} text={keyFigure.label} />
      </div>
    ) : null;
  }
  if (block.type === QUESTIONNAIRE_FIGURE_NODE_TYPE) {
    const spec = parseQuestionnaireFigureSpec(block.attrs);
    const figure = spec ? figures[spec.figureId] : undefined;
    return figure ? (
      <div
        key={key}
        id={`figura-${figure.spec.figureId}`}
        className={cn(reportBlockSpacingClassName, "scroll-mt-28")}
      >
        <QuestionnaireReportFigure figure={figure} showUnavailable={showUnavailable} />
      </div>
    ) : null;
  }
  return undefined;
}

export function QuestionnaireReportBody({
  contentRich,
  figures,
  showUnavailable = false,
}: QuestionnaireReportBodyProps) {
  return (
    <PublicRichText
      value={contentRich}
      textClassName={reportTextClassName}
      renderCustomBlock={(block, key) =>
        renderReportBlock(block, key, { figures, showUnavailable })
      }
    />
  );
}
