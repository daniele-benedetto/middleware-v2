import { i18n } from "@/lib/i18n/public";

const percentageFormatter = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 1 });
const numberFormatter = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 2 });

export type AnalysisNumericBucket = { minimum: number; maximum: number };
export type AnalysisNumericBucketScale = {
  discrete: boolean;
  numericType: "scale" | "integer" | "decimal";
};

export function formatAnalysisPercentage(value: number) {
  return `${percentageFormatter.format(value)}%`;
}

export function formatAnalysisNumber(value: number) {
  return numberFormatter.format(value);
}

export function formatAnalysisRange(minimum: number, maximum: number) {
  return minimum === maximum
    ? formatAnalysisNumber(minimum)
    : `${formatAnalysisNumber(minimum)}–${formatAnalysisNumber(maximum)}`;
}

function formatIntegerBucket({ minimum, maximum }: AnalysisNumericBucket) {
  const lastIncluded = maximum - 1;
  return lastIncluded <= minimum
    ? formatAnalysisNumber(minimum)
    : `${formatAnalysisNumber(minimum)}–${formatAnalysisNumber(lastIncluded)}`;
}

function formatHalfOpenBucket({ minimum, maximum }: AnalysisNumericBucket) {
  return i18n.public.questionnaireAnalysis.halfOpenInterval(
    formatAnalysisNumber(minimum),
    formatAnalysisNumber(maximum),
  );
}

export function formatAnalysisBucket(
  bucket: AnalysisNumericBucket,
  { discrete, numericType }: AnalysisNumericBucketScale,
) {
  if (discrete || bucket.minimum === bucket.maximum) return formatAnalysisNumber(bucket.minimum);
  if (numericType === "integer") return formatIntegerBucket(bucket);
  return formatHalfOpenBucket(bucket);
}
