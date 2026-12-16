import { publicTypography } from "@/components/public/primitives";
import { i18n } from "@/lib/i18n/public";
import { cn } from "@/lib/utils";

import { AnalysisFieldResults } from "./analysis-field-results";
import { formatQuestionNumber, getAnalysisSectionHeadingId } from "./analysis-format";

import type { AnalysisSection } from "./analysis-sections";
import type { Ref } from "react";

const strings = i18n.public.questionnaireAnalysis;

export function AnalysisSectionPanel({
  section,
  sectionCount,
  panelId,
  panelRef,
}: {
  section: AnalysisSection;
  sectionCount: number;
  panelId: string;
  panelRef: Ref<HTMLElement>;
}) {
  const headingId = getAnalysisSectionHeadingId(section.id);

  return (
    <section
      ref={panelRef}
      id={panelId}
      aria-labelledby={headingId}
      className="min-w-0 p-4 sm:p-6 md:border-l md:border-foreground md:p-8 lg:p-10"
    >
      <header className="grid gap-3 border-b-2 border-foreground pb-6 md:pb-8">
        <p className={cn(publicTypography.smallKicker, "text-accent")}>
          {strings.sectionPosition(
            formatQuestionNumber(section.index),
            formatQuestionNumber(sectionCount - 1),
          )}
        </p>
        <h3
          id={headingId}
          className="font-heading text-[clamp(30px,3.4vw,48px)] leading-[0.95] font-black tracking-[-0.035em] text-balance text-foreground"
        >
          {section.title}
        </h3>
        {section.description ? (
          <p className={cn(publicTypography.editorialBody, "max-w-[62ch] text-body-text")}>
            {section.description}
          </p>
        ) : null}
      </header>
      <div className="pt-8 md:pt-10">
        {section.questions.map((question) => (
          <AnalysisFieldResults key={question.field.id} question={question} />
        ))}
      </div>
    </section>
  );
}
