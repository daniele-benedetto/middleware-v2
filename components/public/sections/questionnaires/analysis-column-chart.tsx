import { cn } from "@/lib/utils";

export type AnalysisColumn = { key: string; axisLabel: string; percentage: number };

const AXIS_MAX_LABELS = 8;

function axisStep(count: number) {
  return Math.max(1, Math.ceil(count / AXIS_MAX_LABELS));
}

export function AnalysisColumnChart({ columns }: { columns: AnalysisColumn[] }) {
  const highest = Math.max(0, ...columns.map((column) => column.percentage));
  const step = axisStep(columns.length);

  return (
    <div aria-hidden="true" data-analysis-chart="columns" className="grid gap-2">
      <div className="flex h-36 items-end gap-px border-b border-foreground sm:h-44">
        {columns.map((column) => (
          <span key={column.key} className="flex h-full min-w-0 flex-1 items-end">
            <span
              className={cn(
                "block w-full",
                column.percentage > 0 && column.percentage === highest
                  ? "bg-accent"
                  : "bg-foreground/70",
              )}
              style={{ height: highest > 0 ? `${(column.percentage / highest) * 100}%` : "0%" }}
            />
          </span>
        ))}
      </div>
      <div className="flex gap-px font-ui text-[11px] leading-none text-muted tabular-nums">
        {columns.map((column, index) => (
          <span key={column.key} className="min-w-0 flex-1 overflow-visible whitespace-nowrap">
            {index % step === 0 ? column.axisLabel : null}
          </span>
        ))}
      </div>
    </div>
  );
}
