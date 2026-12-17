import "server-only";

import { aggregateQuestionnaireAnalysisField } from "@/lib/server/modules/questionnaires/service/analysis";
import { allocateWholePercentages } from "@/lib/server/modules/questionnaires/service/statistics";

import type { QuestionnaireFigureData } from "@/lib/server/modules/questionnaire-reports/dto/figure-data";
import type { FigureRecord } from "@/lib/server/modules/questionnaire-reports/service/figure-fields";
import type { QuestionnaireField } from "@/lib/server/modules/questionnaires/schema";
import type { TemporalBucketUnit } from "@/lib/server/modules/questionnaires/service/statistics";

type DateField = Extract<QuestionnaireField, { type: "date" | "datetime" }>;
type TimeData = Extract<QuestionnaireFigureData, { kind: "time" }>;

const dayFormatter = new Intl.DateTimeFormat("it-IT", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const monthFormatter = new Intl.DateTimeFormat("it-IT", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function toUtcDate(value: string) {
  return new Date(`${value.slice(0, 10)}T00:00:00Z`);
}

export function formatTimeBucketLabel(date: string, unit: TemporalBucketUnit) {
  const parsed = toUtcDate(date);
  if (unit === "year") return String(parsed.getUTCFullYear());
  if (unit === "quarter") {
    return `T${Math.floor(parsed.getUTCMonth() / 3) + 1} ${parsed.getUTCFullYear()}`;
  }
  if (unit === "month") return monthFormatter.format(parsed);
  return dayFormatter.format(parsed);
}

function emptyTime(): TimeData {
  return { kind: "time", bins: [] };
}

export function buildTimeFigure(field: DateField, records: FigureRecord[]): TimeData {
  const result = aggregateQuestionnaireAnalysisField(field, records);
  if (!result || result.kind !== "date") return emptyTime();
  const percentages = allocateWholePercentages(
    result.distribution.map((bucket) => bucket.count),
    result.distribution.reduce((sum, bucket) => sum + bucket.count, 0),
  );
  return {
    kind: "time",
    bins: result.distribution.map((bucket, index) => ({
      label: formatTimeBucketLabel(bucket.date, result.bucketUnit),
      percentage: percentages[index],
    })),
  };
}

export function buildHourFigure(field: DateField, records: FigureRecord[]): TimeData {
  const result = aggregateQuestionnaireAnalysisField(field, records);
  if (!result || result.kind !== "date" || !result.hourDistribution) return emptyTime();
  const hours = result.hourDistribution;
  const percentages = allocateWholePercentages(
    hours.map((bucket) => bucket.count),
    hours.reduce((sum, bucket) => sum + bucket.count, 0),
  );
  return {
    kind: "time",
    bins: hours.map((bucket, index) => ({
      label: String(bucket.hour),
      percentage: percentages[index],
    })),
  };
}
