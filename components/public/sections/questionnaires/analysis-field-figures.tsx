import { i18n } from "@/lib/i18n/public";

import { formatAnalysisNumber } from "./analysis-number-format";

import type { AnalysisField } from "./analysis-field";

type NumberField = Extract<AnalysisField, { kind: "number" }>;

const strings = i18n.public.questionnaireAnalysis;

function middleHalf(field: NumberField) {
  if (field.numericType === "scale" || field.q1 === null || field.q3 === null) return null;
  if (field.q1 === field.q3) return null;
  return strings.middleHalf(formatAnalysisNumber(field.q1), formatAnalysisNumber(field.q3));
}

export function AnalysisFieldFigures({ field }: { field: AnalysisField }) {
  if (field.kind !== "number" || field.median === null) return null;
  const spread = middleHalf(field);

  return (
    <dl className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
      <div className="flex items-baseline gap-3">
        <dt className="font-ui text-[11px] font-bold tracking-[0.03em] text-muted uppercase">
          {strings.median}
        </dt>
        <dd className="font-heading text-[clamp(32px,3vw,44px)] leading-none font-black tracking-[-0.02em] text-accent tabular-nums">
          {formatAnalysisNumber(field.median)}
        </dd>
      </div>
      {spread ? (
        <div>
          <dt className="sr-only">{strings.middleHalfLabel}</dt>
          <dd className="font-editorial text-[16px] text-body-text">{spread}</dd>
        </div>
      ) : null}
    </dl>
  );
}
