import "server-only";

import {
  isQuestionnaireFigureChartCompatible,
  listQuestionnaireFigureSecondFieldTypes,
  requiresQuestionnaireFigureSecondField,
} from "@/lib/questionnaire-reports/chart-compatibility";
import { isCategorySourceField } from "@/lib/server/modules/questionnaire-reports/service/figure-categories";
import {
  buildBarsFigure,
  buildDivergingFigure,
  buildDumbbellFigure,
  buildGridDivergingFigure,
  buildHeatmapFigure,
  buildPartsFigure,
} from "@/lib/server/modules/questionnaire-reports/service/figure-choice";
import {
  indexQuestionnaireFields,
  isNumericFigureField,
  type FigureRecord,
} from "@/lib/server/modules/questionnaire-reports/service/figure-fields";
import {
  buildHistogramFigure,
  buildMirrorFigure,
  buildScatterFigure,
} from "@/lib/server/modules/questionnaire-reports/service/figure-numeric";
import {
  buildHourFigure,
  buildTimeFigure,
} from "@/lib/server/modules/questionnaire-reports/service/figure-time";
import { withQuestionnaireOptionVisibility } from "@/lib/server/modules/questionnaires/service/analysis";

import type { QuestionnaireFigureSpec } from "@/lib/questionnaire-reports/figure-spec";
import type {
  QuestionnaireFigureData,
  QuestionnaireFigureUnavailableReason,
  QuestionnaireResolvedFigure,
} from "@/lib/server/modules/questionnaire-reports/dto/figure-data";
import type {
  QuestionnaireDefinition,
  QuestionnaireField,
} from "@/lib/server/modules/questionnaires/schema";

export type QuestionnaireFigureContext = {
  fields: ReadonlyMap<string, QuestionnaireField>;
  records: FigureRecord[];
};

export function createQuestionnaireFigureContext(
  definition: QuestionnaireDefinition,
  responses: Array<{ answers: unknown }>,
): QuestionnaireFigureContext {
  return {
    fields: indexQuestionnaireFields(definition),
    records: withQuestionnaireOptionVisibility(definition, responses),
  };
}

function unavailable(reason: QuestionnaireFigureUnavailableReason): QuestionnaireFigureData {
  return { kind: "unavailable", reason };
}

function resolveSecondField(
  spec: QuestionnaireFigureSpec,
  context: QuestionnaireFigureContext,
): QuestionnaireField | null {
  const field = spec.secondFieldId ? context.fields.get(spec.secondFieldId) : undefined;
  if (!field) return null;
  return listQuestionnaireFigureSecondFieldTypes(spec.chart).some((type) => type === field.type)
    ? field
    : null;
}

function buildCategoryFigure(
  field: QuestionnaireField,
  spec: QuestionnaireFigureSpec,
  context: QuestionnaireFigureContext,
): QuestionnaireFigureData | null {
  if (!isCategorySourceField(field)) return null;
  switch (spec.chart) {
    case "rankedBars":
    case "columns":
      return buildBarsFigure(field, context.records, spec);
    case "segmentedBar":
    case "waffle":
      return buildPartsFigure(field, context.records, spec);
    case "diverging":
      return buildDivergingFigure(field, context.records, spec);
    case "dumbbell": {
      const groupField = resolveSecondField(spec, context);
      if (!groupField) return unavailable("missingSecondField");
      return (
        buildDumbbellFigure(field, groupField, context.records, spec) ??
        unavailable("missingGroups")
      );
    }
    default:
      return null;
  }
}

function buildNumericFigure(
  field: QuestionnaireField,
  spec: QuestionnaireFigureSpec,
  context: QuestionnaireFigureContext,
): QuestionnaireFigureData | null {
  if (!isNumericFigureField(field)) return null;
  if (spec.chart === "histogram") return buildHistogramFigure(field, context.records);
  if (spec.chart !== "scatter" && spec.chart !== "mirrorHistogram") return null;
  const second = resolveSecondField(spec, context);
  if (!second || !isNumericFigureField(second)) return unavailable("missingSecondField");
  if (spec.chart === "mirrorHistogram") return buildMirrorFigure(field, second, context.records);
  return buildScatterFigure(field, second, context.records) ?? unavailable("noAnswers");
}

function buildGridFigure(
  field: QuestionnaireField,
  spec: QuestionnaireFigureSpec,
  context: QuestionnaireFigureContext,
): QuestionnaireFigureData | null {
  if (field.type !== "grid") return null;
  if (spec.chart === "heatmap") return buildHeatmapFigure(field, context.records, spec);
  if (spec.chart === "diverging") return buildGridDivergingFigure(field, context.records, spec);
  return null;
}

function buildTemporalFigure(
  field: QuestionnaireField,
  spec: QuestionnaireFigureSpec,
  context: QuestionnaireFigureContext,
): QuestionnaireFigureData | null {
  if (field.type !== "date" && field.type !== "datetime") return null;
  if (spec.chart === "timeColumns") return buildTimeFigure(field, context.records);
  if (spec.chart === "hourColumns") return buildHourFigure(field, context.records);
  return null;
}

function buildFigureData(
  field: QuestionnaireField,
  spec: QuestionnaireFigureSpec,
  context: QuestionnaireFigureContext,
): QuestionnaireFigureData {
  if (!isQuestionnaireFigureChartCompatible(spec.chart, field.type)) {
    return unavailable("incompatibleChart");
  }
  if (requiresQuestionnaireFigureSecondField(spec.chart) && !resolveSecondField(spec, context)) {
    return unavailable("missingSecondField");
  }
  if (context.records.length === 0) return unavailable("noAnswers");
  return (
    buildCategoryFigure(field, spec, context) ??
    buildNumericFigure(field, spec, context) ??
    buildGridFigure(field, spec, context) ??
    buildTemporalFigure(field, spec, context) ??
    unavailable("incompatibleChart")
  );
}

export function resolveQuestionnaireFigure(
  spec: QuestionnaireFigureSpec,
  context: QuestionnaireFigureContext,
): QuestionnaireResolvedFigure {
  const field = context.fields.get(spec.fieldId);
  if (!field) return { spec, question: null, data: unavailable("missingField") };
  return { spec, question: field.label, data: buildFigureData(field, spec, context) };
}
