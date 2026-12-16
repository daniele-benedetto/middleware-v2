import { QUESTIONNAIRE_ANALYSIS_TIMEZONE } from "@/lib/server/modules/questionnaires/dto/public";
import { getQuestionnaireScaleValues } from "@/lib/server/modules/questionnaires/schema/definition";

import type { QuestionnaireField } from "@/lib/server/modules/questionnaires/schema";

export type NumericDistributionBucket = {
  minimum: number;
  maximum: number;
  count: number;
  percentage: number;
};

export type TemporalDistributionBucket = {
  date: string;
  start: string;
  end: string;
  count: number;
  percentage: number;
};

export type TemporalBucketUnit = "day" | "week" | "month" | "quarter" | "year";
export type TemporalMeaning = "distribution" | "event";

export function calculatePercentage(count: number, total: number) {
  return total === 0 ? 0 : (roundStatistic((count / total) * 100) ?? 0);
}

export function roundStatistic(value: number | null) {
  return value === null ? null : Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateMean(values: number[]) {
  if (values.length === 0) return null;
  return roundStatistic(values.reduce((sum, value) => sum + value, 0) / values.length);
}

function quantile(values: number[], proportion: number) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((left, right) => left - right);
  const position = (sorted.length - 1) * proportion;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  const value =
    lower === upper
      ? sorted[lower]
      : sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
  return roundStatistic(value);
}

export function calculateMedian(values: number[]) {
  return quantile(values, 0.5);
}

export function calculateQuartiles(values: number[]) {
  const q1 = quantile(values, 0.25);
  const q3 = quantile(values, 0.75);
  return { q1, q3, iqr: q1 === null || q3 === null ? null : roundStatistic(q3 - q1) };
}

export const QUESTIONNAIRE_INTEGER_DISCRETE_MAX_VALUES = 12;

export type IntegerVisualization = "discrete" | "histogram";

export function resolveIntegerVisualization(
  field: { integerVisualization?: IntegerVisualization },
  values: number[],
): IntegerVisualization {
  if (field.integerVisualization) return field.integerVisualization;
  return new Set(values).size <= QUESTIONNAIRE_INTEGER_DISCRETE_MAX_VALUES
    ? "discrete"
    : "histogram";
}

export function isDiscreteDistribution(
  field: Extract<QuestionnaireField, { type: "scale" | "integer" | "decimal" }>,
  values: number[],
) {
  if (field.type === "scale") return true;
  return field.type === "integer" && resolveIntegerVisualization(field, values) === "discrete";
}

export function createNumericDistribution(
  field: Extract<QuestionnaireField, { type: "scale" | "integer" | "decimal" }>,
  values: number[],
  total: number = values.length,
): { discrete: boolean; distribution: NumericDistributionBucket[] } {
  const discrete = isDiscreteDistribution(field, values);
  if (values.length === 0) return { discrete, distribution: [] };
  if (discrete) return { discrete, distribution: createDiscreteBuckets(field, values, total) };
  return {
    discrete,
    distribution: createHistogramBuckets(values, total, field.type === "integer"),
  };
}

function createDiscreteBuckets(
  field: Extract<QuestionnaireField, { type: "scale" | "integer" | "decimal" }>,
  values: number[],
  total: number,
): NumericDistributionBucket[] {
  const counts = new Map<number, number>();
  values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1));
  if (field.type === "scale") {
    getQuestionnaireScaleValues(field).forEach((value) =>
      counts.set(value, counts.get(value) ?? 0),
    );
  }

  return [...counts]
    .sort(([left], [right]) => left - right)
    .map(([value, count]) => ({
      minimum: roundStatistic(value) ?? value,
      maximum: roundStatistic(value) ?? value,
      count,
      percentage: calculatePercentage(count, total),
    }));
}

const HISTOGRAM_MAX_BUCKETS = 8;
const NICE_WIDTH_FACTORS = [1, 2, 5] as const;

function nextNiceWidth(minimumWidth: number) {
  const magnitude = 10 ** Math.floor(Math.log10(minimumWidth));
  const widths = [...NICE_WIDTH_FACTORS, 10].map((factor) =>
    Number((factor * magnitude).toPrecision(12)),
  );
  return widths.find((width) => width >= minimumWidth) ?? 10 * magnitude;
}

function widthDecimals(width: number) {
  return Math.max(0, -Math.floor(Math.log10(width)));
}

function roundToWidth(value: number, width: number) {
  return Number(value.toFixed(widthDecimals(width)));
}

function countHistogramBuckets(start: number, maximum: number, width: number) {
  return Math.floor((maximum - start) / width + 1e-9) + 1;
}

function selectHistogramWidth(
  minimum: number,
  maximum: number,
  valueCount: number,
  integer: boolean,
) {
  const targetBuckets = Math.min(
    HISTOGRAM_MAX_BUCKETS,
    Math.max(2, Math.ceil(Math.sqrt(valueCount))),
  );
  const rawWidth = (maximum - minimum) / targetBuckets;
  let width = rawWidth > 0 ? nextNiceWidth(rawWidth) : 1;
  if (integer) width = Math.max(1, Math.round(width));
  while (
    countHistogramBuckets(Math.floor(minimum / width) * width, maximum, width) >
    HISTOGRAM_MAX_BUCKETS
  ) {
    width = nextNiceWidth(width * 1.000001);
  }
  return width;
}

function createHistogramBuckets(
  values: number[],
  total: number,
  integer: boolean,
): NumericDistributionBucket[] {
  const minimum = Math.min(...values);
  const maximum = Math.max(...values);
  const width = selectHistogramWidth(minimum, maximum, values.length, integer);
  const start = roundToWidth(Math.floor(minimum / width) * width, width);
  const bucketCount = countHistogramBuckets(start, maximum, width);
  const counts = Array.from({ length: bucketCount }, () => 0);

  values.forEach((value) => {
    const index = Math.min(bucketCount - 1, Math.floor((value - start) / width + 1e-9));
    counts[index] += 1;
  });

  return counts.map((count, index) => ({
    minimum: roundToWidth(start + width * index, width),
    maximum: roundToWidth(start + width * (index + 1), width),
    count,
    percentage: calculatePercentage(count, total),
  }));
}

const romeDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: QUESTIONNAIRE_ANALYSIS_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function dateKey(value: string) {
  return value.length === 10 ? value : romeDateFormatter.format(new Date(value));
}

function startOfWeek(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`);
  const offset = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - offset);
  return date.toISOString().slice(0, 10);
}

function startOfMonth(value: string) {
  return `${value.slice(0, 7)}-01`;
}

function startOfQuarter(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`);
  const month = Math.floor(date.getUTCMonth() / 3) * 3;
  date.setUTCMonth(month, 1);
  return date.toISOString().slice(0, 10);
}

function startOfYear(value: string) {
  return `${value.slice(0, 4)}-01-01`;
}

function endOfBucket(value: string, unit: TemporalBucketUnit) {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + (unit === "day" ? 1 : unit === "week" ? 7 : 0));
  if (unit === "month") date.setUTCMonth(date.getUTCMonth() + 1);
  if (unit === "quarter") date.setUTCMonth(date.getUTCMonth() + 3);
  if (unit === "year") date.setUTCFullYear(date.getUTCFullYear() + 1);
  return date.toISOString().slice(0, 10);
}

function bucketKey(value: string, unit: TemporalBucketUnit) {
  if (unit === "day") return dateKey(value);
  if (unit === "week") return startOfWeek(value);
  if (unit === "month") return startOfMonth(value);
  if (unit === "quarter") return startOfQuarter(value);
  return startOfYear(value);
}

const BUCKET_UNIT_MAX_SPAN_DAYS: Array<[TemporalBucketUnit, number]> = [
  ["day", 31],
  ["week", 183],
  ["month", 1096],
  ["quarter", 1826],
];

function spanInDays(first: string, last: string) {
  const start = new Date(`${first}T00:00:00.000Z`).getTime();
  const end = new Date(`${last}T00:00:00.000Z`).getTime();
  return Math.round((end - start) / 86_400_000);
}

export function selectTemporalBucketUnit(dates: string[]): TemporalBucketUnit {
  const span = spanInDays(dates[0], dates.at(-1) ?? dates[0]);
  return BUCKET_UNIT_MAX_SPAN_DAYS.find(([, maximum]) => span <= maximum)?.[0] ?? "year";
}

function createBucketKeys(start: string, end: string, unit: TemporalBucketUnit) {
  const keys: string[] = [];
  let current = start;
  while (current <= end && keys.length < 120) {
    keys.push(current);
    current = endOfBucket(current, unit);
  }
  return keys;
}

export function createTemporalDistribution(
  values: string[],
  temporalMeaning: TemporalMeaning = "distribution",
): {
  bucketUnit: TemporalBucketUnit;
  includeEmptyBuckets: boolean;
  distribution: TemporalDistributionBucket[];
} {
  if (values.length === 0) {
    return {
      bucketUnit: "day",
      includeEmptyBuckets: temporalMeaning === "event",
      distribution: [],
    };
  }

  const dates = values.map(dateKey).sort();
  const bucketUnit = selectTemporalBucketUnit(dates);
  const counts = new Map<string, number>();

  dates.forEach((value) => {
    const key = bucketKey(value, bucketUnit);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  });

  const firstBucket = bucketKey(dates[0], bucketUnit);
  const lastBucket = bucketKey(dates.at(-1) ?? dates[0], bucketUnit);
  const allBucketKeys = createBucketKeys(firstBucket, lastBucket, bucketUnit);
  const includeEmptyBuckets = temporalMeaning === "event" && allBucketKeys.at(-1) === lastBucket;
  const keys = includeEmptyBuckets ? allBucketKeys : [...counts.keys()].sort();

  return {
    bucketUnit,
    includeEmptyBuckets,
    distribution: keys.map((date) => {
      const count = counts.get(date) ?? 0;
      return {
        date,
        start: date,
        end: endOfBucket(date, bucketUnit),
        count,
        percentage: calculatePercentage(count, dates.length),
      };
    }),
  };
}

export function createHourlyDistribution(values: string[]) {
  const counts = new Map<number, number>();
  const formatter = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    hourCycle: "h23",
    timeZone: QUESTIONNAIRE_ANALYSIS_TIMEZONE,
  });
  for (let hour = 0; hour < 24; hour += 1) counts.set(hour, 0);
  values.forEach((value) => {
    const hour = Number(
      formatter.formatToParts(new Date(value)).find((part) => part.type === "hour")?.value ?? 0,
    );
    counts.set(hour, (counts.get(hour) ?? 0) + 1);
  });

  return [...counts].map(([hour, count]) => ({
    hour,
    count,
    percentage: calculatePercentage(count, values.length),
  }));
}

export function roundWholePercentage(count: number, total: number) {
  return total === 0 ? 0 : Math.round((count / total) * 100);
}

export function allocateWholePercentages(counts: number[], total: number) {
  if (total === 0) return counts.map(() => 0);
  const exact = counts.map((count) => (count / total) * 100);
  const floors = exact.map((value) => Math.floor(value + 1e-9));
  const target = Math.round(exact.reduce((sum, value) => sum + value, 0));
  const missing = target - floors.reduce((sum, value) => sum + value, 0);
  const byRemainder = exact
    .map((value, index) => ({ index, remainder: value - floors[index] }))
    .sort((left, right) => right.remainder - left.remainder || left.index - right.index);
  byRemainder.slice(0, Math.max(0, missing)).forEach(({ index }) => {
    floors[index] += 1;
  });
  return floors;
}
