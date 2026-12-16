import { AnalysisFieldFigures } from "./analysis-field-figures";
import { AnalysisFieldHeader } from "./analysis-field-header";
import { getAnalysisFieldAnchorId } from "./analysis-format";
import { AnalysisTable } from "./analysis-table";

import type { AnalysisSectionQuestion } from "./analysis-sections";

export function AnalysisFieldResults({ question }: { question: AnalysisSectionQuestion }) {
  return (
    <article
      aria-labelledby={getAnalysisFieldAnchorId(question.field.id)}
      className="grid gap-5 border-t border-foreground/25 py-8 first:border-t-0 first:pt-0 last:pb-0 md:py-10"
    >
      <AnalysisFieldHeader field={question.field} index={question.index} />
      <AnalysisFieldFigures field={question.field} />
      <AnalysisTable field={question.field} />
    </article>
  );
}
