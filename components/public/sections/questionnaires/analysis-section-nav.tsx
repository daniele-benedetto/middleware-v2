import { publicInteraction } from "@/components/public/primitives";
import { i18n } from "@/lib/i18n/public";
import { cn } from "@/lib/utils";

import { formatQuestionNumber } from "./analysis-format";

import type { AnalysisSection } from "./analysis-sections";
import type { Ref } from "react";

const strings = i18n.public.questionnaireAnalysis;

function AnalysisSectionNavItem({
  section,
  selected,
  panelId,
  onSelect,
}: {
  section: AnalysisSection;
  selected: boolean;
  panelId: string;
  onSelect: (sectionId: string) => void;
}) {
  return (
    <li className="shrink-0 border-r border-foreground last:border-r-0 md:border-r-0 md:border-b md:last:border-b-0">
      <button
        type="button"
        aria-controls={panelId}
        aria-current={selected ? "true" : undefined}
        data-section-id={section.id}
        onClick={() => onSelect(section.id)}
        className={cn(
          publicInteraction.cardSurface,
          "flex min-h-14 w-full items-baseline gap-3 px-4 py-4 text-left text-foreground focus-visible:outline-offset-[-3px] sm:px-6 md:px-8 md:py-5",
          selected
            ? "bg-surface-hover shadow-(--interactive-rail-shadow-bottom) md:shadow-(--interactive-rail-shadow)"
            : "bg-background",
        )}
      >
        <span
          aria-hidden="true"
          className="shrink-0 font-heading text-[13px] leading-[1.2] font-black text-accent tabular-nums"
        >
          {formatQuestionNumber(section.index)}
        </span>
        <span className="grid min-w-0 gap-1">
          <span className="font-heading text-[15px] leading-[1.2] font-bold tracking-[-0.01em] whitespace-nowrap md:text-[17px] md:whitespace-normal">
            {section.title}
          </span>
          <span className="hidden font-ui text-[12px] leading-none text-muted md:block">
            {strings.sectionQuestionCount(section.questions.length)}
          </span>
        </span>
      </button>
    </li>
  );
}

export function AnalysisSectionNav({
  sections,
  activeSectionId,
  panelId,
  listRef,
  onSelect,
}: {
  sections: AnalysisSection[];
  activeSectionId: string;
  panelId: string;
  listRef: Ref<HTMLOListElement>;
  onSelect: (sectionId: string) => void;
}) {
  return (
    <nav
      aria-label={strings.sectionsNavAriaLabel}
      data-analysis-section-nav
      className="sticky top-(--public-issue-chrome-height) z-30 min-w-0 self-start border-b border-foreground bg-background md:max-h-[calc(100dvh-var(--public-issue-chrome-height))] md:overflow-y-auto md:border-b-0"
    >
      <ol
        ref={listRef}
        className="relative flex overflow-x-auto overscroll-x-contain [scrollbar-width:none] md:flex-col md:overflow-x-visible"
      >
        {sections.map((section) => (
          <AnalysisSectionNavItem
            key={section.id}
            section={section}
            selected={section.id === activeSectionId}
            panelId={panelId}
            onSelect={onSelect}
          />
        ))}
      </ol>
    </nav>
  );
}
