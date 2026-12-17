import { cn } from "@/lib/utils";

import { formatReportPercentage, reportPalette } from "./report-palette";

export type RankedBarItem = {
  id: string;
  label: string;
  percentage: number;
  emphasis?: boolean;
  other?: boolean;
};

function rankedBarColor(item: RankedBarItem) {
  if (item.emphasis) return reportPalette.accent;
  if (item.other) return reportPalette.other;
  return reportPalette.context;
}

function RankedBarValue({ percentage }: { percentage: number }) {
  return (
    <span className="font-heading text-[16px] leading-none font-black text-foreground tabular-nums">
      {formatReportPercentage(percentage)}
    </span>
  );
}

function SharedTotalBar({ item }: { item: RankedBarItem }) {
  return (
    <span className="flex items-center gap-3">
      <span
        data-tip={`${item.label}\n${formatReportPercentage(item.percentage)} di chi ha risposto`}
        className="block h-5 shrink-0 rounded-r-[3px]"
        style={{ width: `${item.percentage * 0.86}%`, backgroundColor: rankedBarColor(item) }}
      />
      <RankedBarValue percentage={item.percentage} />
    </span>
  );
}

function IndependentShareBar({ item }: { item: RankedBarItem }) {
  return (
    <span className="flex items-center gap-3">
      <span
        data-tip={`${item.label}\n${formatReportPercentage(item.percentage)} di chi ha risposto`}
        className="relative block h-5 min-w-0 flex-1 overflow-hidden rounded-[3px]"
        style={{ backgroundColor: reportPalette.track }}
      >
        <span
          className="absolute inset-y-0 left-0"
          style={{ width: `${item.percentage}%`, backgroundColor: rankedBarColor(item) }}
        />
      </span>
      <span className="w-11 shrink-0 text-right">
        <RankedBarValue percentage={item.percentage} />
      </span>
    </span>
  );
}

export function ReportRankedBars({
  items,
  independentShares = false,
}: {
  items: RankedBarItem[];
  independentShares?: boolean;
}) {
  return (
    <ol className="grid gap-4 md:gap-3">
      {items.map((item) => (
        <li
          key={item.id}
          className="grid gap-1.5 md:grid-cols-[13rem_minmax(0,1fr)] md:items-center md:gap-5"
        >
          <span
            className={cn(
              "font-ui text-[14px] leading-tight text-foreground sm:text-[15px] md:text-right",
              item.emphasis && "font-bold",
            )}
          >
            {item.label}
          </span>
          {independentShares ? <IndependentShareBar item={item} /> : <SharedTotalBar item={item} />}
        </li>
      ))}
    </ol>
  );
}

export type OrderedColumn = { id: string; label: string; percentage: number; emphasis?: boolean };

export function ReportOrderedColumns({
  columns,
  bracketLabel,
}: {
  columns: OrderedColumn[];
  bracketLabel?: string;
}) {
  const maximum = Math.max(1, ...columns.map((column) => column.percentage));
  const emphasisCount = columns.filter((column) => column.emphasis).length;
  const emphasisStart = columns.findIndex((column) => column.emphasis) + 1;

  return (
    <div
      className="grid gap-x-2 sm:gap-x-3"
      style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}
    >
      {columns.map((column) => (
        <div key={column.id} className="flex h-56 min-w-0 flex-col justify-end sm:h-64">
          <span className="mb-1.5 text-center font-heading text-[15px] font-black text-foreground tabular-nums sm:text-[17px]">
            {formatReportPercentage(column.percentage)}
          </span>
          <span
            data-tip={`${column.label}\n${formatReportPercentage(column.percentage)}`}
            className="block rounded-t-[3px]"
            style={{
              height: `${(column.percentage / maximum) * 80}%`,
              backgroundColor: column.emphasis ? reportPalette.accent : reportPalette.context,
            }}
          />
        </div>
      ))}
      <span aria-hidden className="col-span-full h-px bg-foreground" />
      {columns.map((column) => (
        <span
          key={column.id}
          className="mt-2 min-w-0 text-center font-ui text-[11px] leading-tight text-muted sm:text-[13px]"
        >
          {column.label}
        </span>
      ))}
      {bracketLabel && emphasisCount > 0 ? (
        <span
          className="mt-4 border-t-2 border-accent pt-2 font-ui text-[13px] font-bold text-accent sm:text-[14px]"
          style={{ gridColumn: `${emphasisStart} / ${emphasisStart + emphasisCount}` }}
        >
          {bracketLabel}
        </span>
      ) : null}
    </div>
  );
}

export type SegmentedPart = {
  id: string;
  label: string;
  percentage: number;
  color: string;
};

export function ReportSegmentedBar({ parts }: { parts: SegmentedPart[] }) {
  return (
    <div className="flex h-12 gap-0.5 sm:h-14">
      {parts.map((part) => (
        <span
          key={part.id}
          data-tip={`${part.label}\n${formatReportPercentage(part.percentage)}`}
          className="block rounded-[3px]"
          style={{ width: `${part.percentage}%`, backgroundColor: part.color }}
        />
      ))}
    </div>
  );
}

export type DivergingSide = "left" | "neutral" | "right";
export type DivergingSegmentValue = {
  label: string;
  percentage: number;
  side: DivergingSide;
  step: number;
};
export type DivergingRow = { id: string; label: string; segments: DivergingSegmentValue[] };

const LEFT_RAMP = [reportPalette.accentSoft, reportPalette.accent, "#6a1b06"] as const;
const RIGHT_RAMP = [reportPalette.coolSoft, reportPalette.cool, "#073c50"] as const;

function countSideSteps(segments: DivergingSegmentValue[], side: DivergingSide) {
  return segments.filter((segment) => segment.side === side).length;
}

export function resolveDivergingColor(segment: DivergingSegmentValue, sideSteps: number) {
  if (segment.side === "neutral") return { color: reportPalette.neutral, inverse: false };
  const ramp = segment.side === "left" ? LEFT_RAMP : RIGHT_RAMP;
  const index = Math.min(ramp.length - 1, sideSteps === 1 ? 1 : segment.step);
  return { color: ramp[index], inverse: index >= 1 };
}

function sumSide(segments: DivergingSegmentValue[], side: DivergingSide) {
  return segments
    .filter((segment) => segment.side === side)
    .reduce((total, segment) => total + segment.percentage, 0);
}

function neutralHalf(segments: DivergingSegmentValue[]) {
  return sumSide(segments, "neutral") / 2;
}

function measureDivergingSides(rows: DivergingRow[]) {
  return {
    left: Math.max(
      1,
      ...rows.map((row) => sumSide(row.segments, "left") + neutralHalf(row.segments)),
    ),
    right: Math.max(
      1,
      ...rows.map((row) => sumSide(row.segments, "right") + neutralHalf(row.segments)),
    ),
  };
}

const NEUTRAL_LABEL_MINIMUM = 16;

function DivergingSegment({
  segment,
  width,
  sideSteps,
  rounded,
  showValue,
}: {
  segment: DivergingSegmentValue;
  width: number;
  sideSteps: number;
  rounded: string;
  showValue: boolean;
}) {
  const { color, inverse } = resolveDivergingColor(segment, sideSteps);
  return (
    <span
      data-tip={`${segment.label}\n${formatReportPercentage(segment.percentage)}`}
      className={cn(
        "flex h-full items-center justify-start px-2 font-heading text-[13px] font-black tabular-nums sm:text-[14px]",
        rounded,
        inverse ? "text-background" : "text-foreground",
      )}
      style={{ width: `${width}%`, backgroundColor: color }}
    >
      {showValue && segment.percentage >= 9 ? formatReportPercentage(segment.percentage) : null}
    </span>
  );
}

function DivergingSideTotal({
  value,
  labels,
  color,
  alignEnd = false,
}: {
  value: number;
  labels: string[];
  color: string;
  alignEnd?: boolean;
}) {
  return (
    <span className={cn("grid gap-1", alignEnd && "text-right")}>
      <span
        className="font-heading text-[26px] leading-none font-black tabular-nums"
        style={{ color }}
      >
        {formatReportPercentage(value)}
      </span>
      <span className="font-ui text-[12px] text-muted">{labels.join(" + ").toLowerCase()}</span>
    </span>
  );
}

export function ReportDivergingBars({
  rows,
  showSegmentValues,
}: {
  rows: DivergingRow[];
  showSegmentValues: boolean;
}) {
  const sides = measureDivergingSides(rows);
  const centerPercentage = (sides.left / (sides.left + sides.right)) * 100;
  const reference = rows[0]?.segments ?? [];
  const leftSteps = countSideSteps(reference, "left");
  const rightSteps = countSideSteps(reference, "right");
  const leftLabels = reference
    .filter((segment) => segment.side === "left")
    .map((item) => item.label);
  const rightLabels = reference
    .filter((segment) => segment.side === "right")
    .map((item) => item.label);
  const showRowLabels = rows.length > 1;

  return (
    <div className="grid gap-7">
      {rows.map((row) => {
        const half = neutralHalf(row.segments);
        const neutral = row.segments.find((segment) => segment.side === "neutral");
        return (
          <div key={row.id} className="grid gap-2.5">
            {showRowLabels ? (
              <div className="flex items-baseline justify-between gap-4">
                <span className="font-ui text-[15px] leading-tight font-bold text-foreground sm:text-[16px]">
                  {row.label}
                </span>
                <span className="shrink-0 font-heading text-[18px] leading-none font-black tabular-nums">
                  <span style={{ color: reportPalette.accent }}>
                    {formatReportPercentage(sumSide(row.segments, "left"))}
                  </span>
                  <span className="mx-1.5 text-muted">·</span>
                  <span style={{ color: reportPalette.cool }}>
                    {formatReportPercentage(sumSide(row.segments, "right"))}
                  </span>
                </span>
              </div>
            ) : (
              <div className="flex items-baseline justify-between gap-4">
                <DivergingSideTotal
                  value={sumSide(row.segments, "left")}
                  labels={leftLabels}
                  color={reportPalette.accent}
                />
                <DivergingSideTotal
                  value={sumSide(row.segments, "right")}
                  labels={rightLabels}
                  color={reportPalette.cool}
                  alignEnd
                />
              </div>
            )}
            <div
              className="relative grid h-9"
              style={{ gridTemplateColumns: `${sides.left}fr ${sides.right}fr` }}
            >
              <div className="flex h-full justify-end gap-0.5 pr-px">
                {row.segments
                  .filter((segment) => segment.side === "left")
                  .map((segment) => (
                    <DivergingSegment
                      key={segment.label}
                      segment={segment}
                      width={(segment.percentage / sides.left) * 100}
                      sideSteps={leftSteps}
                      rounded="rounded-[3px]"
                      showValue={showSegmentValues}
                    />
                  ))}
                {neutral ? (
                  <DivergingSegment
                    segment={neutral}
                    width={(half / sides.left) * 100}
                    sideSteps={1}
                    rounded="rounded-l-[3px]"
                    showValue={showSegmentValues && neutral.percentage >= NEUTRAL_LABEL_MINIMUM}
                  />
                ) : null}
              </div>
              <div className="flex h-full gap-0.5 pl-px">
                {neutral ? (
                  <DivergingSegment
                    segment={neutral}
                    width={(half / sides.right) * 100}
                    sideSteps={1}
                    rounded="rounded-r-[3px]"
                    showValue={false}
                  />
                ) : null}
                {row.segments
                  .filter((segment) => segment.side === "right")
                  .map((segment) => (
                    <DivergingSegment
                      key={segment.label}
                      segment={segment}
                      width={(segment.percentage / sides.right) * 100}
                      sideSteps={rightSteps}
                      rounded="rounded-[3px]"
                      showValue={showSegmentValues}
                    />
                  ))}
              </div>
              <span
                aria-hidden
                className="absolute -inset-y-1.5 w-px bg-foreground"
                style={{ left: `${centerPercentage}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export type WaffleGroup = { id: string; label: string; percentage: number; color: string };

export function ReportWaffle({ groups }: { groups: WaffleGroup[] }) {
  const cells = groups.flatMap((group) =>
    Array.from({ length: group.percentage }, (_, index) => ({
      group,
      key: `${group.id}-${index}`,
    })),
  );
  return (
    <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:gap-10">
      <div className="grid w-full max-w-[18rem] grid-cols-10 gap-1">
        {cells.map(({ group, key }) => (
          <span
            key={key}
            data-tip={`${group.label}\n${formatReportPercentage(group.percentage)} · un quadrato = 1%`}
            className="aspect-square rounded-[2px]"
            style={{ backgroundColor: group.color }}
          />
        ))}
      </div>
      <ul className="grid gap-4">
        {groups.map((group) => (
          <li key={group.id} className="grid gap-1">
            <span
              className="font-heading text-[clamp(32px,4vw,48px)] leading-none font-black tracking-[-0.03em]"
              style={{
                color: group.color === reportPalette.accent ? reportPalette.accent : undefined,
              }}
            >
              {formatReportPercentage(group.percentage)}
            </span>
            <span className="flex items-center gap-2 font-ui text-[14px] text-foreground sm:text-[15px]">
              <span
                aria-hidden
                className="size-3 shrink-0 rounded-[2px]"
                style={{ backgroundColor: group.color }}
              />
              {group.label}
            </span>
          </li>
        ))}
        <li className="font-ui text-[12px] text-muted">Un quadrato = 1%</li>
      </ul>
    </div>
  );
}

export type MirrorBin = { label: string; left: number; right: number };

export function ReportMirrorHistogram({
  bins,
  leftLabel,
  rightLabel,
  leftMedianIndex,
  rightMedianIndex,
  leftMedianLabel,
  rightMedianLabel,
}: {
  bins: MirrorBin[];
  leftLabel: string;
  rightLabel: string;
  leftMedianIndex: number | null;
  rightMedianIndex: number | null;
  leftMedianLabel: string;
  rightMedianLabel: string;
}) {
  const maximum = Math.max(1, ...bins.flatMap((bin) => [bin.left, bin.right]));
  return (
    <div className="grid gap-1.5">
      <div className="grid grid-cols-[minmax(0,1fr)_4rem_minmax(0,1fr)] font-ui text-[11px] font-black tracking-[0.08em] uppercase sm:grid-cols-[minmax(0,1fr)_5rem_minmax(0,1fr)]">
        <span className="text-right" style={{ color: reportPalette.sequential[3] }}>
          {leftLabel}
        </span>
        <span />
        <span style={{ color: reportPalette.cool }}>{rightLabel}</span>
      </div>
      {bins.map((bin, index) => (
        <div
          key={`${bin.label}-${index}`}
          className="grid h-8 grid-cols-[minmax(0,1fr)_4rem_minmax(0,1fr)] items-center sm:grid-cols-[minmax(0,1fr)_5rem_minmax(0,1fr)]"
        >
          <div className="relative flex h-full items-center justify-end gap-2">
            {index === leftMedianIndex ? (
              <span className="absolute left-0 font-ui text-[11px] font-black text-foreground uppercase sm:text-[12px]">
                ◂ {leftMedianLabel}
              </span>
            ) : null}
            <span className="font-ui text-[12px] text-muted tabular-nums">
              {formatReportPercentage(bin.left)}
            </span>
            <span
              data-tip={`${leftLabel} · ${bin.label}\n${formatReportPercentage(bin.left)}`}
              className="h-full rounded-l-[4px]"
              style={{
                width: `${(bin.left / maximum) * 80}%`,
                backgroundColor: reportPalette.sequential[3],
                outline: index === leftMedianIndex ? "2px solid #000" : undefined,
                outlineOffset: 2,
              }}
            />
          </div>
          <span className="text-center font-ui text-[12px] font-bold text-foreground sm:text-[13px]">
            {bin.label}
          </span>
          <div className="relative flex h-full items-center gap-2">
            <span
              data-tip={`${rightLabel} · ${bin.label}\n${formatReportPercentage(bin.right)}`}
              className="h-full rounded-r-[4px]"
              style={{
                width: `${(bin.right / maximum) * 80}%`,
                backgroundColor: reportPalette.cool,
                outline: index === rightMedianIndex ? "2px solid #000" : undefined,
                outlineOffset: 2,
              }}
            />
            <span className="font-ui text-[12px] text-muted tabular-nums">
              {formatReportPercentage(bin.right)}
            </span>
            {index === rightMedianIndex ? (
              <span className="absolute right-0 font-ui text-[11px] font-black text-foreground uppercase sm:text-[12px]">
                {rightMedianLabel} ▸
              </span>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}
