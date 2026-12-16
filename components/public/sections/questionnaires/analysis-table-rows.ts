import { i18n } from "@/lib/i18n/public";

import {
  formatAnalysisDateAxisLabel,
  formatAnalysisDateBucket,
  formatAnalysisHour,
} from "./analysis-date-format";
import { formatAnalysisBucket } from "./analysis-number-format";

import type { AnalysisTableField } from "./analysis-field";

export type ReportedAnalysisField = Exclude<AnalysisTableField, { kind: "suppressed" | "grid" }>;
type ChoiceField = Extract<ReportedAnalysisField, { kind: "choice" }>;
type BooleanField = Extract<ReportedAnalysisField, { kind: "boolean" }>;
type DateField = Extract<ReportedAnalysisField, { kind: "date" }>;
type NumberField = Extract<ReportedAnalysisField, { kind: "number" }>;

export type AnalysisTableRow = {
  key: string;
  label: string;
  axisLabel?: string;
  note?: string;
  count?: number;
  percentage: number | null;
};

export type AnalysisTableChart = "stacked" | "columns";

export type AnalysisTableSection = {
  key: string;
  caption: string;
  rowHeader: string;
  rows: AnalysisTableRow[];
  chart?: AnalysisTableChart;
};

export const ANALYSIS_STACKED_SCALE_MAX_VALUES = 11;

const strings = i18n.public.questionnaireAnalysis;

function readCount(value: object): number | undefined {
  return "count" in value && typeof value.count === "number" ? value.count : undefined;
}

function choiceOptionNote(option: ChoiceField["options"][number]) {
  if (!option.conditional) return undefined;
  return option.percentage === null
    ? strings.conditionalOptionSuppressedNote
    : strings.conditionalOptionNote;
}

function choiceRows(field: ChoiceField): AnalysisTableRow[] {
  return field.options.map((option) => ({
    key: option.id,
    label: option.label,
    note: choiceOptionNote(option),
    count: readCount(option),
    percentage: option.percentage,
  }));
}

function booleanRows(field: BooleanField): AnalysisTableRow[] {
  const counts = "trueCount" in field ? { true: field.trueCount, false: field.falseCount } : null;
  return [
    { key: "true", label: field.trueLabel, count: counts?.true, percentage: field.truePercentage },
    {
      key: "false",
      label: field.falseLabel,
      count: counts?.false,
      percentage: field.falsePercentage,
    },
  ];
}

function scaleAnchorNote(field: NumberField, index: number) {
  if (field.numericType !== "scale") return undefined;
  if (index === 0) return field.minLabel;
  if (index === field.distribution.length - 1) return field.maxLabel;
  return undefined;
}

function numberRows(field: NumberField): AnalysisTableRow[] {
  const buckets = field.distribution.map((bucket, index) => ({
    key: `${bucket.minimum}-${bucket.maximum}`,
    label: formatAnalysisBucket(bucket, field),
    note: scaleAnchorNote(field, index),
    count: readCount(bucket),
    percentage: bucket.percentage,
  }));
  const alternatives = (field.alternatives ?? []).map((alternative) => ({
    key: alternative.id,
    label: alternative.label,
    count: readCount(alternative),
    percentage: alternative.percentage,
  }));
  return [...buckets, ...alternatives];
}

function periodRows(field: DateField): AnalysisTableRow[] {
  return field.distribution.map((bucket) => ({
    key: bucket.start,
    label: formatAnalysisDateBucket(bucket.date, field.bucketUnit),
    axisLabel: formatAnalysisDateAxisLabel(bucket.date, field.bucketUnit),
    count: readCount(bucket),
    percentage: bucket.percentage,
  }));
}

function hourRows(field: DateField): AnalysisTableRow[] {
  return (field.hourDistribution ?? []).map((item) => ({
    key: String(item.hour),
    label: formatAnalysisHour(item.hour),
    axisLabel: String(item.hour).padStart(2, "0"),
    count: readCount(item),
    percentage: item.percentage,
  }));
}

function isStackedScale(field: NumberField) {
  return (
    field.numericType === "scale" &&
    !field.alternatives?.length &&
    field.distribution.length <= ANALYSIS_STACKED_SCALE_MAX_VALUES
  );
}

function numberSection(field: NumberField, caption: string): AnalysisTableSection {
  return {
    key: "distribution",
    caption,
    rowHeader: field.discrete ? strings.value : strings.interval,
    rows: numberRows(field),
    ...(isStackedScale(field) ? { chart: "stacked" as const } : {}),
  };
}

function dateSections(field: DateField, caption: string): AnalysisTableSection[] {
  const periods: AnalysisTableSection = {
    key: "periods",
    caption,
    rowHeader: strings.period,
    rows: periodRows(field),
    ...(field.temporalMeaning === "event" ? { chart: "columns" as const } : {}),
  };
  const hours: AnalysisTableSection = {
    key: "hours",
    caption: strings.hourTableCaption(field.label),
    rowHeader: strings.hour,
    rows: hourRows(field),
    chart: "columns",
  };

  if (field.timeDetail === "hourOfDay") return [hours];
  if (field.timeDetail === "dayHour" && hours.rows.length > 0) return [periods, hours];
  return [periods];
}

export function buildAnalysisTableSections(field: ReportedAnalysisField): AnalysisTableSection[] {
  const caption = strings.tableCaption(field.label);
  if (field.kind === "choice") {
    return [{ key: "options", caption, rowHeader: strings.answer, rows: choiceRows(field) }];
  }
  if (field.kind === "boolean") {
    return [{ key: "boolean", caption, rowHeader: strings.answer, rows: booleanRows(field) }];
  }
  if (field.kind === "number") return [numberSection(field, caption)];
  return dateSections(field, caption);
}
