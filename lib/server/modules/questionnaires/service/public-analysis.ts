import "server-only";

import {
  allocateWholePercentages,
  roundWholePercentage,
} from "@/lib/server/modules/questionnaires/service/statistics";

import type {
  PublicQuestionnaireAnalysisFieldDto,
  QuestionnaireAnalysisFieldDto,
} from "@/lib/server/modules/questionnaires/dto/public";
import type { QuestionnaireGridField } from "@/lib/server/modules/questionnaires/schema/definition";

export const QUESTIONNAIRE_PUBLIC_MIN_RESPONSES = 10;

type InternalField<Kind extends QuestionnaireAnalysisFieldDto["kind"]> = Extract<
  QuestionnaireAnalysisFieldDto,
  { kind: Kind }
>;
type PublicField<Kind extends PublicQuestionnaireAnalysisFieldDto["kind"]> = Extract<
  PublicQuestionnaireAnalysisFieldDto,
  { kind: Kind }
>;

function toPublicBase(field: QuestionnaireAnalysisFieldDto) {
  return {
    id: field.id,
    label: field.label,
    description: field.description,
    fieldType: field.fieldType,
    hasResponses: field.responseCount > 0,
  };
}

function sumCounts(items: Array<{ count: number }>) {
  return items.reduce((total, item) => total + item.count, 0);
}

function allocateItemPercentages(items: Array<{ count: number }>) {
  return allocateWholePercentages(
    items.map((item) => item.count),
    sumCounts(items),
  );
}

type InternalChoiceOption = InternalField<"choice">["options"][number];

function isOptionBaseSuppressed(option: InternalChoiceOption) {
  return option.baseCount !== undefined && option.baseCount < QUESTIONNAIRE_PUBLIC_MIN_RESPONSES;
}

function allocateUnconditionalPercentages(field: InternalField<"choice">) {
  return allocateWholePercentages(
    field.options.map((option) => (option.conditional ? 0 : option.count)),
    field.responseCount,
  );
}

function toPublicOptionPercentage(
  option: InternalChoiceOption,
  field: InternalField<"choice">,
  allocated: number,
) {
  if (isOptionBaseSuppressed(option)) return null;
  if (option.conditional) return roundWholePercentage(option.count, option.baseCount ?? 0);
  return field.multiple ? roundWholePercentage(option.count, field.responseCount) : allocated;
}

function toPublicChoiceField(field: InternalField<"choice">): PublicField<"choice"> {
  const allocated = allocateUnconditionalPercentages(field);
  return {
    ...toPublicBase(field),
    kind: "choice",
    multiple: field.multiple,
    ...(field.resultsOrder ? { resultsOrder: field.resultsOrder } : {}),
    options: field.options.map((option, index) => ({
      id: option.id,
      label: option.label,
      percentage: toPublicOptionPercentage(option, field, allocated[index]),
      rank: option.rank,
      ...(option.isOther ? { isOther: true as const } : {}),
      ...(option.conditional ? { conditional: true as const } : {}),
    })),
  };
}

function toPublicBooleanField(field: InternalField<"boolean">): PublicField<"boolean"> {
  const [truePercentage, falsePercentage] = allocateWholePercentages(
    [field.trueCount, field.falseCount],
    field.responseCount,
  );
  return {
    ...toPublicBase(field),
    kind: "boolean",
    trueLabel: field.trueLabel,
    falseLabel: field.falseLabel,
    truePercentage,
    falsePercentage,
  };
}

function roundPublicQuartile(
  value: number | null,
  numericType: InternalField<"number">["numericType"],
) {
  if (value === null) return null;
  return numericType === "integer" ? Math.round(value) : Math.round(value * 10) / 10;
}

function toPublicNumberField(field: InternalField<"number">): PublicField<"number"> {
  const alternatives = field.alternatives ?? [];
  const percentages = allocateWholePercentages(
    [...field.distribution, ...alternatives].map((item) => item.count),
    field.responseCount,
  );
  const alternativeOffset = field.distribution.length;
  return {
    ...toPublicBase(field),
    kind: "number",
    numericType: field.numericType,
    average: field.average,
    median: field.median,
    q1: roundPublicQuartile(field.q1, field.numericType),
    q3: roundPublicQuartile(field.q3, field.numericType),
    ...(field.minLabel ? { minLabel: field.minLabel } : {}),
    ...(field.maxLabel ? { maxLabel: field.maxLabel } : {}),
    discrete: field.discrete,
    distribution: field.distribution.map((bucket, index) => ({
      minimum: bucket.minimum,
      maximum: bucket.maximum,
      percentage: percentages[index],
    })),
    ...(field.alternatives
      ? {
          alternatives: field.alternatives.map((alternative, index) => ({
            id: alternative.id,
            label: alternative.label,
            percentage: percentages[alternativeOffset + index],
          })),
        }
      : {}),
  };
}

function toPublicDateField(field: InternalField<"date">): PublicField<"date"> {
  const periodPercentages = allocateItemPercentages(field.distribution);
  const hourPercentages = allocateItemPercentages(field.hourDistribution ?? []);
  return {
    ...toPublicBase(field),
    kind: "date",
    temporalType: field.temporalType,
    temporalMeaning: field.temporalMeaning,
    timeDetail: field.timeDetail,
    bucketUnit: field.bucketUnit,
    distribution: field.distribution.map((bucket, index) => ({
      date: bucket.date,
      start: bucket.start,
      end: bucket.end,
      percentage: periodPercentages[index],
    })),
    ...(field.hourDistribution
      ? {
          hourDistribution: field.hourDistribution.map((bucket, index) => ({
            hour: bucket.hour,
            percentage: hourPercentages[index],
          })),
        }
      : {}),
  };
}

function toSuppressedField(field: QuestionnaireAnalysisFieldDto): PublicField<"suppressed"> {
  return { ...toPublicBase(field), kind: "suppressed" };
}

export function isQuestionnairePublicFieldSuppressed(field: QuestionnaireAnalysisFieldDto) {
  return field.responseCount < QUESTIONNAIRE_PUBLIC_MIN_RESPONSES;
}

type InternalGridRow = InternalField<"choice">;

function toPublicGridRowPercentages(row: InternalGridRow) {
  if (isQuestionnairePublicFieldSuppressed(row)) return null;
  return allocateWholePercentages(
    row.options.map((option) => option.count),
    row.responseCount,
  );
}

export function toPublicQuestionnaireGridField(
  field: QuestionnaireGridField,
  rows: InternalGridRow[],
): PublicQuestionnaireAnalysisFieldDto {
  const base = {
    id: field.id,
    label: field.label,
    description: field.description ?? null,
    fieldType: "grid" as const,
    hasResponses: rows.some((row) => row.responseCount > 0),
  };
  const publicRows = field.rows.map((row, index) => ({
    id: row.id,
    label: row.label,
    percentages: rows[index] ? toPublicGridRowPercentages(rows[index]) : null,
  }));
  if (publicRows.every((row) => row.percentages === null)) {
    return { ...base, kind: "suppressed" };
  }
  return {
    ...base,
    kind: "grid",
    columns: field.columns.map((column) => ({ id: column.id, label: column.label })),
    rows: publicRows,
  };
}

export function toPublicQuestionnaireAnalysisField(
  field: QuestionnaireAnalysisFieldDto,
): PublicQuestionnaireAnalysisFieldDto {
  if (isQuestionnairePublicFieldSuppressed(field)) return toSuppressedField(field);
  switch (field.kind) {
    case "choice":
      return toPublicChoiceField(field);
    case "boolean":
      return toPublicBooleanField(field);
    case "number":
      return toPublicNumberField(field);
    case "date":
      return toPublicDateField(field);
  }
}
