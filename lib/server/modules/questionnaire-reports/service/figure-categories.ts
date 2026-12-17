import "server-only";

import {
  formatFigureNumber,
  parseFigureAnswer,
  type FigureRecord,
} from "@/lib/server/modules/questionnaire-reports/service/figure-fields";
import { getQuestionnaireScaleValues } from "@/lib/server/modules/questionnaires/schema/logic";
import { aggregateQuestionnaireAnalysisField } from "@/lib/server/modules/questionnaires/service/analysis";
import {
  allocateWholePercentages,
  roundWholePercentage,
} from "@/lib/server/modules/questionnaires/service/statistics";

import type { QuestionnaireField } from "@/lib/server/modules/questionnaires/schema";

export type FigureCategory = {
  id: string;
  label: string;
  count: number;
  base: number;
  isOther: boolean;
  definitionIndex: number;
};

export type FigureCategoryCounts = {
  multiple: boolean;
  total: number;
  categories: FigureCategory[];
};

type CategorySourceField = Extract<
  QuestionnaireField,
  { type: "singleChoice" | "multipleChoice" | "boolean" | "scale" }
>;

export function isCategorySourceField(field: QuestionnaireField): field is CategorySourceField {
  return (
    field.type === "singleChoice" ||
    field.type === "multipleChoice" ||
    field.type === "boolean" ||
    field.type === "scale"
  );
}

function countChoiceCategories(
  field: Extract<QuestionnaireField, { type: "singleChoice" | "multipleChoice" }>,
  records: FigureRecord[],
): FigureCategoryCounts {
  const result = aggregateQuestionnaireAnalysisField(field, records);
  if (!result || result.kind !== "choice") {
    return { multiple: field.type === "multipleChoice", total: 0, categories: [] };
  }
  const definitionOrder = new Map(field.options.map((option, index) => [option.id, index]));
  return {
    multiple: result.multiple,
    total: result.responseCount,
    categories: result.options.map((option) => ({
      id: option.id,
      label: option.label,
      count: option.count,
      base: option.baseCount ?? result.responseCount,
      isOther: option.isOther === true,
      definitionIndex: definitionOrder.get(option.id) ?? field.options.length,
    })),
  };
}

function countBooleanCategories(
  field: Extract<QuestionnaireField, { type: "boolean" }>,
  records: FigureRecord[],
): FigureCategoryCounts {
  const answers = records
    .map((record) => parseFigureAnswer(field, record))
    .filter((value): value is boolean => typeof value === "boolean");
  const trueCount = answers.filter(Boolean).length;
  return {
    multiple: false,
    total: answers.length,
    categories: [
      { id: "true", label: field.trueLabel, count: trueCount, definitionIndex: 0 },
      {
        id: "false",
        label: field.falseLabel,
        count: answers.length - trueCount,
        definitionIndex: 1,
      },
    ].map((category) => ({ ...category, base: answers.length, isOther: false })),
  };
}

function labelScaleValue(
  field: Extract<QuestionnaireField, { type: "scale" }>,
  value: number,
  index: number,
  count: number,
) {
  const number = formatFigureNumber(value);
  if (index === 0 && field.minLabel) return `${number} · ${field.minLabel}`;
  if (index === count - 1 && field.maxLabel) return `${number} · ${field.maxLabel}`;
  return number;
}

function countScaleCategories(
  field: Extract<QuestionnaireField, { type: "scale" }>,
  records: FigureRecord[],
): FigureCategoryCounts {
  const answers = records
    .map((record) => parseFigureAnswer(field, record))
    .filter((value): value is number => typeof value === "number");
  const values = getQuestionnaireScaleValues(field);
  return {
    multiple: false,
    total: answers.length,
    categories: values.map((value, index) => ({
      id: String(value),
      label: labelScaleValue(field, value, index, values.length),
      count: answers.filter((answer) => answer === value).length,
      base: answers.length,
      isOther: false,
      definitionIndex: index,
    })),
  };
}

export function countFigureCategories(
  field: CategorySourceField,
  records: FigureRecord[],
): FigureCategoryCounts {
  if (field.type === "boolean") return countBooleanCategories(field, records);
  if (field.type === "scale") return countScaleCategories(field, records);
  return countChoiceCategories(field, records);
}

export function excludeFigureCategories(
  counts: FigureCategoryCounts,
  excludedIds: readonly string[],
): FigureCategoryCounts {
  if (excludedIds.length === 0) return counts;
  const excluded = new Set(excludedIds);
  const removed = counts.categories.filter((category) => excluded.has(category.id));
  const removedCount = counts.multiple ? 0 : removed.reduce((sum, item) => sum + item.count, 0);
  const total = Math.max(0, counts.total - removedCount);
  return {
    multiple: counts.multiple,
    total,
    categories: counts.categories
      .filter((category) => !excluded.has(category.id))
      .map((category) => ({
        ...category,
        base: counts.multiple ? category.base : total,
      })),
  };
}

export function sortFigureCategoriesByDefinition(categories: FigureCategory[]) {
  return [...categories].sort((left, right) => left.definitionIndex - right.definitionIndex);
}

export function toFigureCategoryPercentages(
  counts: FigureCategoryCounts,
  categories: FigureCategory[],
) {
  if (counts.multiple) {
    return categories.map((category) => roundWholePercentage(category.count, category.base));
  }
  return allocateWholePercentages(
    categories.map((category) => category.count),
    counts.total,
  );
}
