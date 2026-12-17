import "server-only";

import { revalidatePublicQuestionnaireReportContent } from "@/lib/public/server/revalidation";
import { listQuestionnaireFigureCharts } from "@/lib/questionnaire-reports/chart-compatibility";
import { ApiError } from "@/lib/server/http/api-error";
import { questionnaireReportsRepository } from "@/lib/server/modules/questionnaire-reports/repository";
import { describeQuestionnaireFigureBase } from "@/lib/server/modules/questionnaire-reports/service/figure-base";
import {
  createQuestionnaireFigureContext,
  resolveQuestionnaireFigure,
} from "@/lib/server/modules/questionnaire-reports/service/figure-data";
import { toQuestionnaireReportDto } from "@/lib/server/modules/questionnaire-reports/service/mapping";
import { questionnaireDefinitionSchema } from "@/lib/server/modules/questionnaires/schema";
import {
  getQuestionnaireOtherLabel,
  QUESTIONNAIRE_OTHER_OPTION_ID,
} from "@/lib/server/modules/questionnaires/schema/definition";
import { getQuestionnaireScaleValues } from "@/lib/server/modules/questionnaires/schema/logic";

import type { QuestionnaireFigureSpec } from "@/lib/questionnaire-reports/figure-spec";
import type { QuestionnaireFigureFieldDto } from "@/lib/server/modules/questionnaire-reports/dto";
import type { SaveQuestionnaireReportInput } from "@/lib/server/modules/questionnaire-reports/schema";
import type {
  QuestionnaireDefinition,
  QuestionnaireField,
} from "@/lib/server/modules/questionnaires/schema";

function notFound(message: string): never {
  throw new ApiError(404, "NOT_FOUND", message);
}

async function requireQuestionnaire(questionnaireId: string) {
  const questionnaire =
    await questionnaireReportsRepository.getQuestionnaireSummary(questionnaireId);
  return questionnaire ?? notFound("Questionnaire not found");
}

async function requireReport(questionnaireId: string) {
  const report = await questionnaireReportsRepository.getByQuestionnaireId(questionnaireId);
  return report ?? notFound("Questionnaire report not found");
}

async function requireDefinition(questionnaireId: string) {
  const record = await questionnaireReportsRepository.getQuestionnaireForFigures(questionnaireId);
  if (!record) notFound("Questionnaire not found");
  const definition = questionnaireDefinitionSchema.safeParse(record.definition);
  if (!definition.success) {
    throw new ApiError(400, "VALIDATION_ERROR", "Questionnaire definition is invalid");
  }
  return { definition: definition.data, responses: record.responses };
}

function listFieldOptions(field: QuestionnaireField) {
  switch (field.type) {
    case "singleChoice":
    case "multipleChoice":
      return [
        ...field.options.map((option) => ({ id: option.id, label: option.label })),
        ...(field.allowOther
          ? [{ id: QUESTIONNAIRE_OTHER_OPTION_ID, label: getQuestionnaireOtherLabel(field) }]
          : []),
      ];
    case "boolean":
      return [
        { id: "true", label: field.trueLabel },
        { id: "false", label: field.falseLabel },
      ];
    case "scale":
      return getQuestionnaireScaleValues(field).map((value) => ({
        id: String(value),
        label: String(value),
      }));
    case "grid":
      return field.columns.map((column) => ({ id: column.id, label: column.label }));
    default:
      return [];
  }
}

function listFigureFields(definition: QuestionnaireDefinition): QuestionnaireFigureFieldDto[] {
  return definition.steps.flatMap((step) =>
    step.fields
      .filter((field) => listQuestionnaireFigureCharts(field.type).length > 0)
      .map((field) => ({
        id: field.id,
        label: field.label,
        stepTitle: step.title ? step.title : null,
        type: field.type,
        options: listFieldOptions(field),
        suggestedNote: describeQuestionnaireFigureBase(definition, field.id),
      })),
  );
}

export const cmsQuestionnaireReportsService = {
  async getEditor(questionnaireId: string) {
    const questionnaire = await requireQuestionnaire(questionnaireId);
    const report = await questionnaireReportsRepository.getByQuestionnaireId(questionnaireId);
    return { questionnaire, report: report ? toQuestionnaireReportDto(report) : null };
  },
  async save(questionnaireId: string, input: SaveQuestionnaireReportInput) {
    await requireQuestionnaire(questionnaireId);
    const report = await questionnaireReportsRepository.save(questionnaireId, input);
    if (report.status === "PUBLISHED") revalidatePublicQuestionnaireReportContent(questionnaireId);
    return toQuestionnaireReportDto(report);
  },
  async publish(questionnaireId: string) {
    const questionnaire = await requireQuestionnaire(questionnaireId);
    const report = await requireReport(questionnaireId);
    if (questionnaire.status !== "CLOSED") {
      throw new ApiError(409, "CONFLICT", "The questionnaire must be closed before publishing");
    }
    const published = await questionnaireReportsRepository.setStatus(
      questionnaireId,
      "PUBLISHED",
      report.publishedAt ?? new Date(),
    );
    revalidatePublicQuestionnaireReportContent(questionnaireId);
    return toQuestionnaireReportDto(published);
  },
  async unpublish(questionnaireId: string) {
    await requireReport(questionnaireId);
    const report = await questionnaireReportsRepository.setStatus(questionnaireId, "DRAFT", null);
    revalidatePublicQuestionnaireReportContent(questionnaireId);
    return toQuestionnaireReportDto(report);
  },
  async delete(questionnaireId: string) {
    await requireReport(questionnaireId);
    await questionnaireReportsRepository.delete(questionnaireId);
    revalidatePublicQuestionnaireReportContent(questionnaireId);
  },
  async listFigureFields(questionnaireId: string) {
    const { definition } = await requireDefinition(questionnaireId);
    return listFigureFields(definition);
  },
  async previewFigure(questionnaireId: string, spec: QuestionnaireFigureSpec) {
    const { definition, responses } = await requireDefinition(questionnaireId);
    return resolveQuestionnaireFigure(
      spec,
      createQuestionnaireFigureContext(definition, responses),
    );
  },
};
