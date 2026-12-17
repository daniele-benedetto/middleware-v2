import { resolveFigureQuestion } from "@/lib/questionnaire-reports/figure-question";

import {
  ReportDivergingBars,
  ReportMirrorHistogram,
  ReportOrderedColumns,
  ReportRankedBars,
  ReportSegmentedBar,
  ReportWaffle,
  resolveDivergingColor,
} from "./report-bar-charts";
import { ReportFigure, type ReportLegendItem } from "./report-figure";
import { ReportDumbbell, ReportHeatmap } from "./report-matrix-charts";
import { formatReportPercentage, reportPalette } from "./report-palette";
import { ReportScatter } from "./report-scatter";

import type { QuestionnaireFigureSpec } from "@/lib/questionnaire-reports/figure-spec";
import type {
  QuestionnaireFigureData,
  QuestionnaireResolvedFigure,
} from "@/lib/server/modules/questionnaire-reports/dto/figure-data";
import type { ReactNode } from "react";

type Data<Kind extends QuestionnaireFigureData["kind"]> = Extract<
  QuestionnaireFigureData,
  { kind: Kind }
>;

type FigureBody = { chart: ReactNode; legend?: ReportLegendItem[] };

const CONTEXT_PART_COLORS = [reportPalette.other, reportPalette.neutral, "#e6ded3"] as const;

const UNAVAILABLE_MESSAGES: Record<Data<"unavailable">["reason"], string> = {
  missingField: "La domanda collegata non esiste più nel questionario.",
  incompatibleChart: "Questo grafico non è adatto al tipo di domanda scelto.",
  missingSecondField: "Scegli la seconda domanda da confrontare.",
  missingGroups: "Scegli i due gruppi da confrontare.",
  noAnswers: "Non ci sono ancora risposte da mostrare.",
};

function formatNumber(value: number, unit = "") {
  const number = value.toLocaleString("it-IT", { maximumFractionDigits: 1 });
  return unit ? `${number} ${unit}` : number;
}

function resolveEmphasizedPartIds(items: Data<"parts">["items"]) {
  const highlighted = items.filter((item) => item.highlighted);
  if (highlighted.length > 0) return new Set(highlighted.map((item) => item.id));
  const largest = items
    .filter((item) => !item.muted)
    .reduce<
      Data<"parts">["items"][number] | null
    >((current, item) => (current === null || item.percentage > current.percentage ? item : current), null);
  return new Set(largest ? [largest.id] : []);
}

function resolvePartColors(items: Data<"parts">["items"]) {
  const emphasized = resolveEmphasizedPartIds(items);
  let contextIndex = 0;
  return items.map((item) => {
    if (emphasized.has(item.id)) return reportPalette.accent;
    if (item.muted) return reportPalette.other;
    const color = CONTEXT_PART_COLORS[contextIndex % CONTEXT_PART_COLORS.length];
    contextIndex += 1;
    return color;
  });
}

function renderBars(data: Data<"bars">, spec: QuestionnaireFigureSpec): FigureBody {
  const anyHighlighted = data.items.some((item) => item.highlighted);
  if (spec.chart === "columns") {
    const highlighted = data.items.filter((item) => item.highlighted);
    const firstIndex = data.items.findIndex((item) => item.highlighted);
    const isContiguous = highlighted.every(
      (item, index) => data.items[firstIndex + index]?.id === item.id,
    );
    const total = highlighted.reduce((sum, item) => sum + item.percentage, 0);
    return {
      chart: (
        <ReportOrderedColumns
          columns={data.items.map((item) => ({
            id: item.id,
            label: item.label,
            percentage: item.percentage,
            emphasis: item.highlighted,
          }))}
          bracketLabel={
            highlighted.length > 1 && isContiguous && !data.multiple
              ? `${formatReportPercentage(total)} insieme`
              : undefined
          }
        />
      ),
    };
  }
  return {
    chart: (
      <ReportRankedBars
        items={data.items.map((item, index) => ({
          id: item.id,
          label: item.label,
          percentage: item.percentage,
          emphasis: anyHighlighted ? item.highlighted : index === 0,
          other: item.muted,
        }))}
      />
    ),
  };
}

function renderParts(data: Data<"parts">, spec: QuestionnaireFigureSpec): FigureBody {
  const colors = resolvePartColors(data.items);
  const parts = data.items.map((item, index) => ({
    id: item.id,
    label: item.label,
    percentage: item.percentage,
    color: colors[index],
  }));
  return {
    legend:
      spec.chart === "waffle"
        ? undefined
        : parts.map((part) => ({
            color: part.color,
            label: part.label,
            value: formatReportPercentage(part.percentage),
          })),
    chart:
      spec.chart === "waffle" ? (
        <ReportWaffle groups={parts} />
      ) : (
        <ReportSegmentedBar parts={parts} />
      ),
  };
}

function renderDiverging(data: Data<"diverging">): FigureBody {
  const sideSteps = (side: "left" | "right" | "neutral") =>
    data.legend.filter((item) => item.side === side).length;
  const singleRow = data.rows.length === 1 ? data.rows[0] : null;
  const valueOf = (label: string) => {
    const segment = singleRow?.segments.find((item) => item.label === label);
    return segment ? formatReportPercentage(segment.percentage) : undefined;
  };
  return {
    legend: data.legend.map((item) => ({
      label: item.label,
      value: valueOf(item.label),
      color: resolveDivergingColor({ ...item, percentage: 0 }, sideSteps(item.side)).color,
    })),
    chart: <ReportDivergingBars rows={data.rows} showSegmentValues={singleRow === null} />,
  };
}

function HistogramMedian({ data, unit }: { data: Data<"histogram">; unit: string }) {
  if (data.median === null) return null;
  return (
    <p className="mb-6 font-ui text-[15px] leading-snug text-foreground">
      Valore centrale{" "}
      <strong className="font-black text-accent">{formatNumber(data.median, unit)}</strong>
      {data.q1 !== null && data.q3 !== null ? (
        <span className="text-muted">
          {" "}
          · metà delle risposte tra {formatNumber(data.q1)} e {formatNumber(data.q3, unit)}
        </span>
      ) : null}
    </p>
  );
}

function renderHistogram(data: Data<"histogram">, spec: QuestionnaireFigureSpec): FigureBody {
  return {
    chart: (
      <div>
        <HistogramMedian data={data} unit={spec.unit} />
        <ReportOrderedColumns
          columns={data.bins.map((bin, index) => ({
            id: `${index}`,
            label: bin.label,
            percentage: bin.percentage,
            emphasis: index === data.medianIndex,
          }))}
        />
      </div>
    ),
  };
}

function renderTime(data: Data<"time">): FigureBody {
  const peak = Math.max(0, ...data.bins.map((bin) => bin.percentage));
  return {
    chart: (
      <ReportOrderedColumns
        columns={data.bins.map((bin, index) => ({
          id: `${index}`,
          label: bin.label,
          percentage: bin.percentage,
          emphasis: bin.percentage === peak && peak > 0,
        }))}
      />
    ),
  };
}

function renderHeatmap(data: Data<"heatmap">): FigureBody {
  return {
    chart: <ReportHeatmap columns={data.columns} rows={data.rows} />,
  };
}

function renderDumbbell(data: Data<"dumbbell">): FigureBody {
  const [first, second] = data.groups;
  return {
    legend: [
      { color: reportPalette.sequential[4], label: first },
      { color: reportPalette.cool, label: second },
    ],
    chart: <ReportDumbbell rows={data.rows} firstLabel={first} secondLabel={second} />,
  };
}

function renderScatter(data: Data<"scatter">, spec: QuestionnaireFigureSpec): FigureBody {
  const xLabel = spec.xLabel || data.xLabel;
  const yLabel = spec.yLabel || data.yLabel;
  return {
    chart: (
      <ReportScatter
        figureId={spec.figureId}
        points={data.points}
        median={data.median}
        aboveShare={data.aboveShare}
        axisMinimum={data.axisMinimum}
        axisMaximum={data.axisMaximum}
        xLabel={xLabel}
        yLabel={yLabel}
        unit={spec.unit}
      />
    ),
  };
}

function renderMirror(data: Data<"mirror">, spec: QuestionnaireFigureSpec): FigureBody {
  const leftLabel = spec.xLabel || data.leftLabel;
  const rightLabel = spec.yLabel || data.rightLabel;
  return {
    chart: (
      <ReportMirrorHistogram
        bins={data.bins}
        leftLabel={leftLabel}
        rightLabel={rightLabel}
        leftMedianIndex={data.leftMedianIndex}
        rightMedianIndex={data.rightMedianIndex}
        leftMedianLabel={
          data.leftMedian === null ? "" : `centro ${formatNumber(data.leftMedian, spec.unit)}`
        }
        rightMedianLabel={
          data.rightMedian === null ? "" : `centro ${formatNumber(data.rightMedian, spec.unit)}`
        }
      />
    ),
  };
}

function renderBody(figure: QuestionnaireResolvedFigure): FigureBody | null {
  const { data, spec } = figure;
  switch (data.kind) {
    case "bars":
      return renderBars(data, spec);
    case "parts":
      return renderParts(data, spec);
    case "diverging":
      return renderDiverging(data);
    case "histogram":
      return renderHistogram(data, spec);
    case "time":
      return renderTime(data);
    case "heatmap":
      return renderHeatmap(data);
    case "dumbbell":
      return renderDumbbell(data);
    case "scatter":
      return renderScatter(data, spec);
    case "mirror":
      return renderMirror(data, spec);
    case "unavailable":
      return null;
  }
}

export function QuestionnaireReportFigureNotice({ message }: { message: string }) {
  return (
    <p className="border-2 border-dashed border-foreground/30 px-4 py-6 text-center font-ui text-[14px] font-semibold text-muted">
      {message}
    </p>
  );
}

const MULTIPLE_CHOICE_NOTE = "Più risposte possibili: la somma supera il 100%.";

function describeFigureNote({ spec, data }: QuestionnaireResolvedFigure) {
  const isMultiple = data.kind === "bars" && data.multiple;
  const parts = [spec.note, isMultiple ? MULTIPLE_CHOICE_NOTE : ""].filter(Boolean);
  return parts.length > 0 ? parts.join(" ") : undefined;
}

export function QuestionnaireReportFigure({
  figure,
  showUnavailable = false,
}: {
  figure: QuestionnaireResolvedFigure;
  showUnavailable?: boolean;
}) {
  const body = renderBody(figure);
  if (!body) {
    return showUnavailable && figure.data.kind === "unavailable" ? (
      <QuestionnaireReportFigureNotice message={UNAVAILABLE_MESSAGES[figure.data.reason]} />
    ) : null;
  }
  const { spec } = figure;
  return (
    <ReportFigure
      title={spec.title || undefined}
      question={resolveFigureQuestion(spec.title, figure.question)}
      legend={body.legend}
      note={describeFigureNote(figure)}
    >
      {body.chart}
    </ReportFigure>
  );
}
