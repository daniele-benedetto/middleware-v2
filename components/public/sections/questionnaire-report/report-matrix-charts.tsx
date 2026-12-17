import { cn } from "@/lib/utils";

import {
  formatReportPercentage,
  isDarkSequentialStep,
  pickSequentialStep,
  reportPalette,
} from "./report-palette";

const HEAT_THRESHOLDS = [12, 22, 32, 48] as const;

export type HeatmapColumn = { id: string; label: string };
export type HeatmapRow = { id: string; label: string; percentages: number[] };

export function ReportHeatmap({ columns, rows }: { columns: HeatmapColumn[]; rows: HeatmapRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[34rem] border-separate border-spacing-1 font-ui">
        <thead>
          <tr>
            <th scope="col" className="w-[30%]" />
            {columns.map((column) => (
              <th
                key={column.id}
                scope="col"
                className="px-1 pb-1 text-center align-bottom text-[11px] leading-tight font-black tracking-[0.06em] text-foreground uppercase"
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <th
                scope="row"
                className="pr-3 text-right text-[14px] leading-tight font-bold text-foreground sm:text-[15px]"
              >
                {row.label}
              </th>
              {row.percentages.map((percentage, index) => {
                const color = pickSequentialStep(percentage, HEAT_THRESHOLDS);
                return (
                  <td
                    key={columns[index]?.id ?? index}
                    data-tip={`${row.label} · ${columns[index]?.label ?? ""}\n${formatReportPercentage(percentage)} della riga`}
                    className={cn(
                      "h-14 rounded-[3px] text-center font-heading text-[18px] font-black tabular-nums sm:h-16 sm:text-[20px]",
                      isDarkSequentialStep(color) || color === reportPalette.sequential[2]
                        ? "text-background"
                        : "text-foreground",
                    )}
                    style={{ backgroundColor: color }}
                  >
                    {formatReportPercentage(percentage)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export type DumbbellRow = { id: string; label: string; first: number; second: number };

function resolveDumbbellMaximum(rows: DumbbellRow[]) {
  const peak = Math.max(0, ...rows.flatMap((row) => [row.first, row.second]));
  return Math.min(100, Math.max(20, Math.ceil(peak / 20) * 20));
}

export function ReportDumbbell({
  rows,
  firstLabel,
  secondLabel,
}: {
  rows: DumbbellRow[];
  firstLabel: string;
  secondLabel: string;
}) {
  const maximum = resolveDumbbellMaximum(rows);
  const ticks = Array.from({ length: maximum / 20 + 1 }, (_, index) => index * 20);
  const position = (value: number) => `${(value / maximum) * 100}%`;
  return (
    <div className="grid gap-1">
      {rows.map((row) => (
        <div
          key={row.id}
          className="grid gap-1.5 py-1.5 md:grid-cols-[13rem_minmax(0,1fr)] md:items-center md:gap-5"
        >
          <span className="font-ui text-[14px] leading-tight text-foreground sm:text-[15px] md:text-right">
            {row.label}
          </span>
          <div className="relative h-6">
            {ticks.map((tick) => (
              <span
                key={tick}
                aria-hidden
                className="absolute inset-y-0 w-px bg-foreground/10"
                style={{ left: position(tick) }}
              />
            ))}
            <span
              aria-hidden
              className="absolute top-1/2 h-0.75 -translate-y-1/2 bg-foreground/30"
              style={{
                left: position(Math.min(row.first, row.second)),
                width: `${(Math.abs(row.first - row.second) / maximum) * 100}%`,
              }}
            />
            <span
              data-tip={`${row.label}\n${firstLabel}: ${formatReportPercentage(row.first)}`}
              className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-background"
              style={{ left: position(row.first), backgroundColor: reportPalette.sequential[4] }}
            />
            <span
              data-tip={`${row.label}\n${secondLabel}: ${formatReportPercentage(row.second)}`}
              className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-background"
              style={{ left: position(row.second), backgroundColor: reportPalette.cool }}
            />
          </div>
        </div>
      ))}
      <div className="grid md:grid-cols-[13rem_minmax(0,1fr)] md:gap-5">
        <span />
        <div className="relative h-5 font-ui text-[11px] text-muted">
          {ticks.map((tick, index) => (
            <span
              key={tick}
              className={cn(
                "absolute",
                index === 0 && "translate-x-0",
                index === ticks.length - 1 && "-translate-x-full",
                index > 0 && index < ticks.length - 1 && "-translate-x-1/2",
              )}
              style={{ left: position(tick) }}
            >
              {tick}%
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ReportKeyFigure({
  value,
  text,
  base,
}: {
  value: string;
  text: string;
  base?: string;
}) {
  return (
    <aside className="grid items-center gap-3 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-8">
      <span className="font-heading text-[clamp(72px,10vw,128px)] leading-[0.82] font-black tracking-[-0.05em] text-accent tabular-nums">
        {value}
      </span>
      <span>
        <span className="block font-heading text-[clamp(19px,1.8vw,24px)] leading-[1.2] font-bold text-foreground">
          {text}
        </span>
        {base ? <span className="mt-2 block font-ui text-[13px] text-muted">{base}</span> : null}
      </span>
    </aside>
  );
}
