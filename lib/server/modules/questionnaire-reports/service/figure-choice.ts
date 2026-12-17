import "server-only";

import {
  countFigureCategories,
  excludeFigureCategories,
  sortFigureCategoriesByDefinition,
  toFigureCategoryPercentages,
  type FigureCategory,
  type FigureCategoryCounts,
} from "@/lib/server/modules/questionnaire-reports/service/figure-categories";
import {
  parseFigureAnswer,
  toChoiceOptionId,
  type FigureRecord,
} from "@/lib/server/modules/questionnaire-reports/service/figure-fields";
import { aggregateQuestionnaireGridRows } from "@/lib/server/modules/questionnaires/service/analysis";
import { allocateWholePercentages } from "@/lib/server/modules/questionnaires/service/statistics";

import type { QuestionnaireFigureSpec } from "@/lib/questionnaire-reports/figure-spec";
import type {
  QuestionnaireDivergingSide,
  QuestionnaireFigureData,
} from "@/lib/server/modules/questionnaire-reports/dto/figure-data";
import type { QuestionnaireField } from "@/lib/server/modules/questionnaires/schema";
import type { QuestionnaireGridField } from "@/lib/server/modules/questionnaires/schema/definition";

type CategoryField = Parameters<typeof countFigureCategories>[0];
type Data<Kind extends QuestionnaireFigureData["kind"]> = Extract<
  QuestionnaireFigureData,
  { kind: Kind }
>;

function toBarItems(
  counts: FigureCategoryCounts,
  categories: FigureCategory[],
  spec: QuestionnaireFigureSpec,
) {
  const percentages = toFigureCategoryPercentages(counts, categories);
  const highlighted = new Set(spec.highlightedOptionIds);
  return categories.map((category, index) => ({
    id: category.id,
    label: category.label,
    percentage: percentages[index],
    highlighted: highlighted.has(category.id),
    muted: category.isOther,
  }));
}

function countIncluded(
  field: CategoryField,
  records: FigureRecord[],
  spec: QuestionnaireFigureSpec,
) {
  return excludeFigureCategories(countFigureCategories(field, records), spec.excludedOptionIds);
}

export function buildBarsFigure(
  field: CategoryField,
  records: FigureRecord[],
  spec: QuestionnaireFigureSpec,
): Data<"bars"> {
  const counts = countIncluded(field, records, spec);
  const categories =
    spec.chart === "columns"
      ? sortFigureCategoriesByDefinition(counts.categories)
      : counts.categories;
  return { kind: "bars", multiple: counts.multiple, items: toBarItems(counts, categories, spec) };
}

export function buildPartsFigure(
  field: CategoryField,
  records: FigureRecord[],
  spec: QuestionnaireFigureSpec,
): Data<"parts"> {
  const counts = countIncluded(field, records, spec);
  const categories = sortFigureCategoriesByDefinition(counts.categories);
  return { kind: "parts", items: toBarItems(counts, categories, spec) };
}

type DivergingPosition = { side: QuestionnaireDivergingSide; step: number };

export function resolveDivergingPositions(
  ids: readonly string[],
  neutralId: string | null,
): DivergingPosition[] {
  const explicitNeutral = neutralId ? ids.indexOf(neutralId) : -1;
  const neutralIndex =
    explicitNeutral >= 0 ? explicitNeutral : ids.length % 2 === 1 ? (ids.length - 1) / 2 : -1;
  const leftCount = neutralIndex >= 0 ? neutralIndex : ids.length / 2;
  return ids.map((_, index) => {
    if (index === neutralIndex) return { side: "neutral", step: 0 };
    if (index < leftCount) return { side: "left", step: leftCount - 1 - index };
    const firstRight = neutralIndex >= 0 ? neutralIndex + 1 : leftCount;
    return { side: "right", step: index - firstRight };
  });
}

type DivergingRowSource = { id: string; label: string; counts: FigureCategoryCounts };

function toDivergingData(
  rows: DivergingRowSource[],
  categories: Array<{ id: string; label: string }>,
  neutralId: string | null,
): Data<"diverging"> {
  const positions = resolveDivergingPositions(
    categories.map((category) => category.id),
    neutralId,
  );
  return {
    kind: "diverging",
    legend: categories.map((category, index) => ({ label: category.label, ...positions[index] })),
    rows: rows.map((row) => {
      const byId = new Map(row.counts.categories.map((category) => [category.id, category.count]));
      const percentages = allocateWholePercentages(
        categories.map((category) => byId.get(category.id) ?? 0),
        row.counts.total,
      );
      return {
        id: row.id,
        label: row.label,
        segments: categories.map((category, index) => ({
          label: category.label,
          percentage: percentages[index],
          ...positions[index],
        })),
      };
    }),
  };
}

function orderedCategories(counts: FigureCategoryCounts) {
  return sortFigureCategoriesByDefinition(counts.categories.filter((item) => !item.isOther));
}

export function buildDivergingFigure(
  field: CategoryField,
  records: FigureRecord[],
  spec: QuestionnaireFigureSpec,
): Data<"diverging"> {
  const counts = countIncluded(field, records, spec);
  return toDivergingData(
    [{ id: field.id, label: field.label, counts }],
    orderedCategories(counts),
    spec.neutralOptionId,
  );
}

function countGridRows(
  field: QuestionnaireGridField,
  records: FigureRecord[],
  spec: QuestionnaireFigureSpec,
) {
  const excluded = new Set(spec.excludedOptionIds);
  return aggregateQuestionnaireGridRows(field, records).map((row, index) => {
    const included = row.options.filter((option) => !excluded.has(option.id));
    return {
      id: field.rows[index]?.id ?? row.id,
      label: field.rows[index]?.label ?? row.label,
      counts: {
        multiple: false,
        total: included.reduce((sum, option) => sum + option.count, 0),
        categories: included.map((option) => ({
          id: option.id,
          label: option.label,
          count: option.count,
          base: 0,
          isOther: false,
          definitionIndex: field.columns.findIndex((column) => column.id === option.id),
        })),
      } satisfies FigureCategoryCounts,
    };
  });
}

function includedGridColumns(field: QuestionnaireGridField, spec: QuestionnaireFigureSpec) {
  const excluded = new Set(spec.excludedOptionIds);
  return field.columns.filter((column) => !excluded.has(column.id));
}

export function buildGridDivergingFigure(
  field: QuestionnaireGridField,
  records: FigureRecord[],
  spec: QuestionnaireFigureSpec,
): Data<"diverging"> {
  return toDivergingData(
    countGridRows(field, records, spec),
    includedGridColumns(field, spec),
    spec.neutralOptionId,
  );
}

export function buildHeatmapFigure(
  field: QuestionnaireGridField,
  records: FigureRecord[],
  spec: QuestionnaireFigureSpec,
): Data<"heatmap"> {
  const columns = includedGridColumns(field, spec);
  return {
    kind: "heatmap",
    columns: columns.map((column) => ({ id: column.id, label: column.label })),
    rows: countGridRows(field, records, spec).map((row) => {
      const byId = new Map(row.counts.categories.map((category) => [category.id, category.count]));
      return {
        id: row.id,
        label: row.label,
        percentages: allocateWholePercentages(
          columns.map((column) => byId.get(column.id) ?? 0),
          row.counts.total,
        ),
      };
    }),
  };
}

function listGroupLabels(field: QuestionnaireField) {
  if (field.type === "boolean") {
    return new Map([
      ["true", field.trueLabel],
      ["false", field.falseLabel],
    ]);
  }
  if (field.type === "singleChoice") {
    return new Map(field.options.map((option) => [option.id, option.label]));
  }
  return new Map<string, string>();
}

export function buildDumbbellFigure(
  field: CategoryField,
  groupField: QuestionnaireField,
  records: FigureRecord[],
  spec: QuestionnaireFigureSpec,
): Data<"dumbbell"> | null {
  const labels = listGroupLabels(groupField);
  const [firstId, secondId] = spec.groupOptionIds;
  if (!firstId || !secondId || !labels.has(firstId) || !labels.has(secondId)) return null;

  const percentagesFor = (groupId: string) => {
    const groupRecords = records.filter(
      (record) => toChoiceOptionId(parseFigureAnswer(groupField, record)) === groupId,
    );
    const counts = countIncluded(field, groupRecords, spec);
    const percentages = toFigureCategoryPercentages(counts, counts.categories);
    return new Map(counts.categories.map((category, index) => [category.id, percentages[index]]));
  };

  const first = percentagesFor(firstId);
  const second = percentagesFor(secondId);
  const overall = countIncluded(field, records, spec);
  return {
    kind: "dumbbell",
    groups: [labels.get(firstId) ?? "", labels.get(secondId) ?? ""],
    rows: overall.categories.map((category) => ({
      id: category.id,
      label: category.label,
      first: first.get(category.id) ?? 0,
      second: second.get(category.id) ?? 0,
    })),
  };
}
