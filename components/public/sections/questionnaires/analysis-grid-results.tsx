import { i18n } from "@/lib/i18n/public";
import { cn } from "@/lib/utils";

import { formatAnalysisPercentage } from "./analysis-number-format";
import { AnalysisRampLegend, AnalysisStackedBar } from "./analysis-stacked-bar";

import type { AnalysisField } from "./analysis-field";

type GridField = Extract<AnalysisField, { kind: "grid" }>;
type GridRow = GridField["rows"][number];

const strings = i18n.public.questionnaireAnalysis;

const headerCellClass =
  "border-b border-foreground px-2 py-2 text-right align-bottom font-ui text-[11px] font-bold tracking-[0.03em] whitespace-nowrap uppercase first:pl-0 first:text-left last:pr-0";
const bodyCellClass = "border-b border-foreground/15 px-2 py-2.5 first:pl-0 last:pr-0";

function GridRowBar({ row, field }: { row: GridRow; field: GridField }) {
  if (row.percentages === null) {
    return <p className="font-ui text-[13px] text-muted">{strings.gridSuppressedRow}</p>;
  }
  return (
    <AnalysisStackedBar
      segments={field.columns.map((column, index) => ({
        key: column.id,
        percentage: row.percentages?.[index] ?? 0,
      }))}
    />
  );
}

function GridBars({ field }: { field: GridField }) {
  return (
    <ul aria-hidden="true" className="grid gap-4">
      {field.rows.map((row) => (
        <li
          key={row.id}
          className="grid gap-2 md:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] md:items-center md:gap-5"
        >
          <span className="font-ui text-[14px] leading-[1.3] font-bold text-foreground sm:text-[15px]">
            {row.label}
          </span>
          <GridRowBar row={row} field={field} />
        </li>
      ))}
    </ul>
  );
}

function GridTable({ field }: { field: GridField }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse font-ui text-[13px] text-foreground">
        <caption className="sr-only">{strings.gridTableCaption(field.label)}</caption>
        <thead>
          <tr>
            <th scope="col" className={headerCellClass}>
              {strings.gridRow}
            </th>
            {field.columns.map((column) => (
              <th key={column.id} scope="col" className={headerCellClass}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {field.rows.map((row) => (
            <tr key={row.id}>
              <th scope="row" className={cn(bodyCellClass, "min-w-40 text-left font-bold")}>
                {row.label}
              </th>
              {row.percentages === null ? (
                <td
                  colSpan={field.columns.length}
                  className={cn(bodyCellClass, "text-right text-muted")}
                >
                  {strings.gridSuppressedRow}
                </td>
              ) : (
                row.percentages.map((percentage, index) => (
                  <td
                    key={field.columns[index]?.id ?? index}
                    className={cn(bodyCellClass, "text-right whitespace-nowrap tabular-nums")}
                  >
                    {formatAnalysisPercentage(percentage)}
                  </td>
                ))
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AnalysisGridResults({ field }: { field: GridField }) {
  return (
    <div className="grid gap-6">
      <AnalysisRampLegend
        items={field.columns.map((column) => ({ key: column.id, label: column.label }))}
      />
      <GridBars field={field} />
      <GridTable field={field} />
    </div>
  );
}
