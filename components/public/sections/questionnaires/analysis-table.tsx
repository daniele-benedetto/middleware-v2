import { i18n } from "@/lib/i18n/public";
import { cn } from "@/lib/utils";

import {
  formatAnalysisBucket,
  formatAnalysisNumber,
  formatAnalysisPercentage,
} from "./analysis-number-format";

import type { AnalysisTableField } from "./analysis-field";

type ReportedField = Exclude<AnalysisTableField, { kind: "suppressed" }>;
type DateField = Extract<ReportedField, { kind: "date" }>;
type NumberField = Extract<ReportedField, { kind: "number" }>;

type TableRow = {
  key: string;
  label: string;
  count?: number;
  percentage: number;
};

type TableSection = {
  key: string;
  caption: string;
  rowHeader: string;
  rows: TableRow[];
};

const strings = i18n.public.questionnaireAnalysis;

function readCount(value: object): number | undefined {
  return "count" in value && typeof value.count === "number" ? value.count : undefined;
}

function readResponseCount(field: ReportedField): number | undefined {
  return "responseCount" in field ? field.responseCount : undefined;
}

function formatDateBucket(value: string, field: DateField) {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return value;
  if (field.bucketUnit === "quarter") {
    return `T${Math.floor(date.getUTCMonth() / 3) + 1} ${date.getUTCFullYear()}`;
  }
  const timeZone = "UTC";
  const options: Intl.DateTimeFormatOptions =
    field.bucketUnit === "year"
      ? { year: "numeric", timeZone }
      : field.bucketUnit === "month"
        ? { month: "long", year: "numeric", timeZone }
        : { day: "numeric", month: "short", year: "numeric", timeZone };
  return new Intl.DateTimeFormat("it-IT", options).format(date);
}

function periodRows(field: DateField): TableRow[] {
  return field.distribution.map((bucket) => ({
    key: bucket.start,
    label: formatDateBucket(bucket.date, field),
    count: readCount(bucket),
    percentage: bucket.percentage,
  }));
}

function hourRows(field: DateField): TableRow[] {
  return (field.hourDistribution ?? []).map((item) => ({
    key: String(item.hour),
    label: `${String(item.hour).padStart(2, "0")}:00`,
    count: readCount(item),
    percentage: item.percentage,
  }));
}

function numberRows(field: NumberField): TableRow[] {
  const buckets = field.distribution.map((bucket) => ({
    key: `${bucket.minimum}-${bucket.maximum}`,
    label: formatAnalysisBucket(bucket, field),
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

function booleanRows(field: Extract<ReportedField, { kind: "boolean" }>): TableRow[] {
  const counts = "trueCount" in field ? { true: field.trueCount, false: field.falseCount } : null;
  return [
    {
      key: "true",
      label: field.trueLabel,
      count: counts?.true,
      percentage: field.truePercentage,
    },
    {
      key: "false",
      label: field.falseLabel,
      count: counts?.false,
      percentage: field.falsePercentage,
    },
  ];
}

function buildSections(field: ReportedField): TableSection[] {
  const caption = strings.tableCaption(field.label);

  if (field.kind === "choice") {
    return [
      {
        key: "options",
        caption,
        rowHeader: strings.answer,
        rows: field.options.map((option) => ({
          key: option.id,
          label: option.label,
          count: readCount(option),
          percentage: option.percentage,
        })),
      },
    ];
  }

  if (field.kind === "boolean") {
    return [{ key: "boolean", caption, rowHeader: strings.answer, rows: booleanRows(field) }];
  }

  if (field.kind === "number") {
    return [
      {
        key: "distribution",
        caption,
        rowHeader: field.discrete ? strings.value : strings.interval,
        rows: numberRows(field),
      },
    ];
  }

  const periods: TableSection = {
    key: "periods",
    caption,
    rowHeader: strings.period,
    rows: periodRows(field),
  };
  const hours: TableSection = {
    key: "hours",
    caption: strings.hourTableCaption(field.label),
    rowHeader: strings.hour,
    rows: hourRows(field),
  };

  if (field.timeDetail === "hourOfDay") return [hours];
  if (field.timeDetail === "dayHour" && hours.rows.length > 0) return [periods, hours];
  return [periods];
}

const headerCellClass =
  "border-b border-foreground px-3 py-2 font-ui text-[11px] font-bold tracking-[0.03em] uppercase first:pl-0 last:pr-0";
const bodyCellClass =
  "border-b border-foreground/15 px-3 py-3 first:pl-0 last:pr-0 group-last:border-b-0";

function clampPercentage(percentage: number) {
  return Math.min(100, Math.max(0, percentage));
}

function findLeadingPercentage(rows: TableRow[]) {
  return Math.max(0, ...rows.map((row) => row.percentage));
}

function PercentageBar({ percentage, leading }: { percentage: number; leading: boolean }) {
  return (
    <span aria-hidden="true" className="mt-2 block h-2.5 w-full bg-foreground/10">
      <span
        className={cn("block h-full", leading ? "bg-accent" : "bg-foreground/70")}
        style={{ width: `${clampPercentage(percentage)}%` }}
      />
    </span>
  );
}

function DataTable({ section, responseCount }: { section: TableSection; responseCount?: number }) {
  const showCounts = responseCount !== undefined;
  const leadingPercentage = findLeadingPercentage(section.rows);

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse font-ui text-[14px] text-foreground sm:text-[15px]">
        <caption className="sr-only">{section.caption}</caption>
        <thead className={showCounts ? undefined : "sr-only"}>
          <tr>
            <th scope="col" className={cn(headerCellClass, "text-left")}>
              {section.rowHeader}
            </th>
            {showCounts ? (
              <th scope="col" className={cn(headerCellClass, "w-px text-right")}>
                {strings.count}
              </th>
            ) : null}
            <th scope="col" className={cn(headerCellClass, "w-px text-right")}>
              {strings.percentage}
            </th>
          </tr>
        </thead>
        <tbody>
          {section.rows.map((row) => (
            <tr key={row.key} className="group">
              <th scope="row" className={cn(bodyCellClass, "text-left align-bottom font-bold")}>
                <span className="block leading-[1.3]">{row.label}</span>
                <PercentageBar
                  percentage={row.percentage}
                  leading={row.percentage > 0 && row.percentage === leadingPercentage}
                />
              </th>
              {showCounts ? (
                <td className={cn(bodyCellClass, "w-px text-right align-bottom tabular-nums")}>
                  {formatAnalysisNumber(row.count ?? 0)}
                </td>
              ) : null}
              <td
                className={cn(
                  bodyCellClass,
                  "w-px min-w-16 text-right align-bottom font-heading text-[18px] leading-none font-black whitespace-nowrap tabular-nums sm:text-[20px]",
                )}
              >
                {formatAnalysisPercentage(row.percentage)}
              </td>
            </tr>
          ))}
        </tbody>
        {showCounts ? (
          <tfoot>
            <tr>
              <th scope="row" className="px-3 py-2.5 pl-0 text-left font-bold text-muted">
                {strings.validResponses}
              </th>
              <td className="px-3 py-2.5 text-right font-bold tabular-nums">
                {formatAnalysisNumber(responseCount)}
              </td>
              <td className="py-2.5 pl-3" />
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  );
}

function AnalysisNotice({ message }: { message: string }) {
  return (
    <p className="border-l-(length:--interactive-rail-width) border-foreground/25 py-1 pl-4 font-editorial text-[17px] text-muted">
      {message}
    </p>
  );
}

export function AnalysisTable({ field }: { field: AnalysisTableField }) {
  if (!field.hasResponses) return <AnalysisNotice message={strings.emptyResults} />;
  if (field.kind === "suppressed") return <AnalysisNotice message={strings.suppressedResults} />;

  return (
    <div className="grid gap-8">
      {buildSections(field).map((section) => (
        <DataTable key={section.key} section={section} responseCount={readResponseCount(field)} />
      ))}
    </div>
  );
}
