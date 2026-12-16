import { cn } from "@/lib/utils";

import { formatAnalysisPercentage } from "./analysis-number-format";
import {
  getAnalysisRampStrength,
  getAnalysisRampStyle,
  getAnalysisRampTextClass,
} from "./analysis-ramp";

export type AnalysisStackedSegment = { key: string; percentage: number };
export type AnalysisLegendItem = { key: string; label: string; note?: string };

const SEGMENT_LABEL_MIN_PERCENTAGE = 8;

export function AnalysisStackedBar({ segments }: { segments: AnalysisStackedSegment[] }) {
  return (
    <span
      aria-hidden="true"
      data-analysis-chart="stacked"
      className="flex h-9 w-full overflow-hidden bg-foreground/10"
    >
      {segments.map((segment, index) => {
        const strength = getAnalysisRampStrength(index, segments.length);
        return segment.percentage > 0 ? (
          <span
            key={segment.key}
            className={cn(
              "analysis-ramp flex min-w-0 items-center justify-center border-r border-background font-ui text-[12px] font-bold tabular-nums last:border-r-0",
              getAnalysisRampTextClass(strength),
            )}
            style={{ ...getAnalysisRampStyle(strength), width: `${segment.percentage}%` }}
          >
            {segment.percentage >= SEGMENT_LABEL_MIN_PERCENTAGE
              ? formatAnalysisPercentage(segment.percentage)
              : null}
          </span>
        ) : null;
      })}
    </span>
  );
}

export function AnalysisRampLegend({
  items,
  spread = false,
}: {
  items: AnalysisLegendItem[];
  spread?: boolean;
}) {
  return (
    <ul
      aria-hidden="true"
      className={cn(
        "flex flex-wrap gap-x-5 gap-y-2 font-ui text-[13px] leading-tight text-foreground",
        spread && "justify-between",
      )}
    >
      {items.map((item, index) => (
        <li key={item.key} className="flex items-center gap-2">
          <span
            className="analysis-ramp size-3 shrink-0"
            style={getAnalysisRampStyle(getAnalysisRampStrength(index, items.length))}
          />
          <span className="font-bold">{item.label}</span>
          {item.note ? <span className="text-muted">{item.note}</span> : null}
        </li>
      ))}
    </ul>
  );
}
