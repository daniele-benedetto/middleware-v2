import { publicTypography } from "@/components/public/primitives";
import { cn } from "@/lib/utils";

import { formatQuestionNumber, getAnalysisFieldAnchorId } from "./analysis-format";

import type { AnalysisField } from "./analysis-field";

export function AnalysisFieldHeader({ field, index }: { field: AnalysisField; index: number }) {
  return (
    <header className="grid gap-2">
      <h4
        id={getAnalysisFieldAnchorId(field.id)}
        data-field-id={field.id}
        className="flex scroll-mt-[var(--public-issue-anchor-offset)] items-baseline gap-3 font-heading text-[clamp(20px,1.9vw,27px)] leading-[1.15] font-black tracking-[-0.02em] text-balance text-foreground"
      >
        <span
          aria-hidden="true"
          className="shrink-0 text-[0.62em] tracking-normal text-accent tabular-nums"
        >
          {formatQuestionNumber(index)}
        </span>
        <span className="min-w-0">{field.label}</span>
      </h4>
      {field.description ? (
        <p className={cn(publicTypography.editorialSmall, "max-w-[68ch] text-body-text")}>
          {field.description}
        </p>
      ) : null}
    </header>
  );
}
