import "server-only";

import {
  formatFigureNumber,
  readNumericFigureAnswer,
  type FigureRecord,
  type NumericFigureField,
} from "@/lib/server/modules/questionnaire-reports/service/figure-fields";
import {
  allocateWholePercentages,
  calculateMedian,
  calculateQuartiles,
  createNumericDistribution,
  roundWholePercentage,
} from "@/lib/server/modules/questionnaires/service/statistics";

import type { QuestionnaireFigureData } from "@/lib/server/modules/questionnaire-reports/dto/figure-data";

type Data<Kind extends QuestionnaireFigureData["kind"]> = Extract<
  QuestionnaireFigureData,
  { kind: Kind }
>;

type Bin = { minimum: number; maximum: number; label: string };

const MAX_BINS = 9;
const DISCRETE_MAX_VALUES = 12;

function readNumbers(field: NumericFigureField, records: FigureRecord[]) {
  return records
    .map((record) => readNumericFigureAnswer(field, record))
    .filter((value): value is number => value !== null);
}

function niceStep(rawStep: number) {
  if (rawStep <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const factor = [1, 2, 2.5, 5, 10].find((candidate) => candidate * magnitude >= rawStep) ?? 10;
  return Number((factor * magnitude).toPrecision(12));
}

function formatRange(minimum: number, maximum: number) {
  return minimum === maximum
    ? formatFigureNumber(minimum)
    : `${formatFigureNumber(minimum)}–${formatFigureNumber(maximum)}`;
}

function binIndexOf(bins: Bin[], value: number) {
  const index = bins.findIndex((bin) => value <= bin.maximum);
  return index === -1 ? bins.length - 1 : index;
}

function countIntoBins(bins: Bin[], values: number[]) {
  const counts = bins.map(() => 0);
  values.forEach((value) => {
    counts[binIndexOf(bins, value)] += 1;
  });
  return allocateWholePercentages(counts, values.length);
}

function medianBinIndex(bins: Bin[], median: number | null) {
  return median === null || bins.length === 0 ? null : binIndexOf(bins, median);
}

function createSharedBins(values: number[], integers: boolean): Bin[] {
  if (values.length === 0) return [];
  const minimum = Math.min(...values);
  const maximum = Math.max(...values);
  if (integers && maximum - minimum + 1 <= DISCRETE_MAX_VALUES) {
    return Array.from({ length: maximum - minimum + 1 }, (_, index) => {
      const value = minimum + index;
      return { minimum: value, maximum: value, label: formatFigureNumber(value) };
    });
  }
  const step = niceStep((maximum - minimum || 1) / MAX_BINS);
  const start = Math.floor(minimum / step) * step;
  const count = Math.max(1, Math.floor((maximum - start) / step + 1e-9) + 1);
  return Array.from({ length: count }, (_, index) => {
    const lower = Number((start + index * step).toPrecision(12));
    const upper = Number((lower + step).toPrecision(12));
    const shownUpper = integers ? upper - 1 : upper;
    return {
      minimum: lower,
      maximum: index === count - 1 ? maximum : integers ? upper - 1 : upper - 1e-9,
      label: formatRange(lower, Math.max(lower, shownUpper)),
    };
  });
}

function isIntegerField(field: NumericFigureField) {
  return field.type === "integer" || (field.type === "scale" && Number.isInteger(field.step ?? 1));
}

export function buildHistogramFigure(
  field: NumericFigureField,
  records: FigureRecord[],
): Data<"histogram"> {
  const values = readNumbers(field, records);
  const { distribution } = createNumericDistribution(field, values);
  const bins = distribution.map((bucket) => ({
    minimum: bucket.minimum,
    maximum: bucket.maximum,
    label: formatRange(bucket.minimum, bucket.maximum),
  }));
  const median = calculateMedian(values);
  const quartiles = calculateQuartiles(values);
  const percentages = allocateWholePercentages(
    distribution.map((bucket) => bucket.count),
    values.length,
  );
  return {
    kind: "histogram",
    bins: bins.map((bin, index) => ({ label: bin.label, percentage: percentages[index] })),
    medianIndex: medianBinIndex(bins, median),
    median,
    q1: quartiles.q1,
    q3: quartiles.q3,
  };
}

export function buildMirrorFigure(
  leftField: NumericFigureField,
  rightField: NumericFigureField,
  records: FigureRecord[],
): Data<"mirror"> {
  const left = readNumbers(leftField, records);
  const right = readNumbers(rightField, records);
  const bins = createSharedBins(
    [...left, ...right],
    isIntegerField(leftField) && isIntegerField(rightField),
  );
  const leftPercentages = countIntoBins(bins, left);
  const rightPercentages = countIntoBins(bins, right);
  const leftMedian = calculateMedian(left);
  const rightMedian = calculateMedian(right);
  return {
    kind: "mirror",
    leftLabel: leftField.label,
    rightLabel: rightField.label,
    bins: bins.map((bin, index) => ({
      label: bin.label,
      left: leftPercentages[index] ?? 0,
      right: rightPercentages[index] ?? 0,
    })),
    leftMedianIndex: medianBinIndex(bins, leftMedian),
    rightMedianIndex: medianBinIndex(bins, rightMedian),
    leftMedian,
    rightMedian,
  };
}

function resolveAxis(values: number[]) {
  const minimum = Math.min(...values);
  const maximum = Math.max(...values);
  const step = niceStep((maximum - minimum || 1) / 5);
  return {
    axisMinimum: Math.floor(minimum / step) * step,
    axisMaximum: Math.ceil(maximum / step) * step,
  };
}

export function buildScatterFigure(
  xField: NumericFigureField,
  yField: NumericFigureField,
  records: FigureRecord[],
): Data<"scatter"> | null {
  const points = records.flatMap((record) => {
    const x = readNumericFigureAnswer(xField, record);
    const y = readNumericFigureAnswer(yField, record);
    return x === null || y === null ? [] : [{ x, y }];
  });
  if (points.length === 0) return null;
  const above = points.filter((point) => point.y > point.x).length;
  return {
    kind: "scatter",
    xLabel: xField.label,
    yLabel: yField.label,
    ...resolveAxis(points.flatMap((point) => [point.x, point.y])),
    points,
    median: {
      x: calculateMedian(points.map((point) => point.x)) ?? 0,
      y: calculateMedian(points.map((point) => point.y)) ?? 0,
    },
    aboveShare: roundWholePercentage(above, points.length),
    medianDifference: calculateMedian(points.map((point) => point.y - point.x)) ?? 0,
  };
}
