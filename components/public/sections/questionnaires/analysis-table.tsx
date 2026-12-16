import { i18n } from "@/lib/i18n/public";
import { cn } from "@/lib/utils";

import { AnalysisColumnChart } from "./analysis-column-chart";
import { AnalysisGridResults } from "./analysis-grid-results";
import { formatAnalysisNumber, formatAnalysisPercentage } from "./analysis-number-format";
import { AnalysisRampLegend, AnalysisStackedBar } from "./analysis-stacked-bar";
import { buildAnalysisTableSections } from "./analysis-table-rows";

import type { AnalysisTableField } from "./analysis-field";
import type {
  AnalysisTableRow,
  AnalysisTableSection,
  ReportedAnalysisField,
} from "./analysis-table-rows";
import type { ReactNode } from "react";

const strings = i18n.public.questionnaireAnalysis;

function readResponseCount(field: ReportedAnalysisField): number | undefined {
  return "responseCount" in field ? field.responseCount : undefined;
}

const headerCellClass =
  "border-b border-foreground px-3 py-2 font-ui text-[11px] font-bold tracking-[0.03em] uppercase first:pl-0 last:pr-0";
const bodyCellClass =
  "border-b border-foreground/15 px-3 first:pl-0 last:pr-0 group-last:border-b-0";

function clampPercentage(percentage: number) {
  return Math.min(100, Math.max(0, percentage));
}

function findLeadingPercentage(rows: AnalysisTableRow[]) {
  return Math.max(0, ...rows.map((row) => row.percentage ?? 0));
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

function PercentageValue({ percentage }: { percentage: number | null }) {
  if (percentage !== null) return formatAnalysisPercentage(percentage);
  return (
    <>
      <span aria-hidden="true">—</span>
      <span className="sr-only">{strings.hiddenPercentage}</span>
    </>
  );
}

function RowLabel({ row, bar }: { row: AnalysisTableRow; bar: ReactNode }) {
  return (
    <>
      <span className="block leading-[1.3]">
        {row.label}
        {row.note ? (
          <span className="ml-2 font-ui text-[12px] font-normal text-muted">{row.note}</span>
        ) : null}
      </span>
      {bar}
    </>
  );
}

function DataTable({
  section,
  responseCount,
}: {
  section: AnalysisTableSection;
  responseCount?: number;
}) {
  const showCounts = responseCount !== undefined;
  const showBars = section.chart === undefined;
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
            <tr key={row.key} className={cn("group", showBars ? "*:py-3" : "*:py-2")}>
              <th scope="row" className={cn(bodyCellClass, "text-left align-bottom font-bold")}>
                <RowLabel
                  row={row}
                  bar={
                    showBars && row.percentage !== null ? (
                      <PercentageBar
                        percentage={row.percentage}
                        leading={row.percentage > 0 && row.percentage === leadingPercentage}
                      />
                    ) : null
                  }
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
                  "w-px min-w-16 text-right align-bottom font-heading leading-none font-black whitespace-nowrap tabular-nums",
                  showBars ? "text-[18px] sm:text-[20px]" : "text-[16px] sm:text-[17px]",
                )}
              >
                <PercentageValue percentage={row.percentage} />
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

function SectionChart({ section }: { section: AnalysisTableSection }) {
  if (section.chart === "columns") {
    return (
      <AnalysisColumnChart
        columns={section.rows.map((row) => ({
          key: row.key,
          axisLabel: row.axisLabel ?? row.label,
          percentage: row.percentage ?? 0,
        }))}
      />
    );
  }
  if (section.chart === "stacked") {
    return (
      <div className="grid gap-3">
        <AnalysisStackedBar
          segments={section.rows.map((row) => ({
            key: row.key,
            percentage: row.percentage ?? 0,
          }))}
        />
        <AnalysisRampLegend
          spread
          items={section.rows.map((row) => ({ key: row.key, label: row.label, note: row.note }))}
        />
      </div>
    );
  }
  return null;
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
  if (field.kind === "grid") return <AnalysisGridResults field={field} />;

  return (
    <div className="grid gap-8">
      {buildAnalysisTableSections(field).map((section) => (
        <div key={section.key} className="grid gap-5">
          <SectionChart section={section} />
          <DataTable section={section} responseCount={readResponseCount(field)} />
        </div>
      ))}
    </div>
  );
}
