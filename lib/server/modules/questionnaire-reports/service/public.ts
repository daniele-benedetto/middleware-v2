import "server-only";

import { collectQuestionnaireFigureSpecs } from "@/lib/questionnaire-reports/figure-spec";
import {
  publicQuestionnaireReportDtoSchema,
  publicQuestionnaireReportTeaserDtoSchema,
} from "@/lib/server/modules/questionnaire-reports/dto/public";
import { publicQuestionnaireReportsRepository } from "@/lib/server/modules/questionnaire-reports/repository/public";
import {
  createQuestionnaireFigureContext,
  resolveQuestionnaireFigure,
} from "@/lib/server/modules/questionnaire-reports/service/figure-data";
import { toPublicQuestionnaireReportTeaser } from "@/lib/server/modules/questionnaire-reports/service/mapping";
import { questionnaireDefinitionSchema } from "@/lib/server/modules/questionnaires/schema";
import { parseOutput } from "@/lib/server/validation/output";

import type { PublicQuestionnaireReportDto } from "@/lib/server/modules/questionnaire-reports/dto/public";
import type { PublicQuestionnaireReportPageRecord } from "@/lib/server/modules/questionnaire-reports/repository/public";

function resolveFigures(record: PublicQuestionnaireReportPageRecord) {
  const definition = questionnaireDefinitionSchema.safeParse(record.questionnaire.definition);
  if (!definition.success) return {};
  const context = createQuestionnaireFigureContext(definition.data, record.questionnaire.responses);
  return Object.fromEntries(
    collectQuestionnaireFigureSpecs(record.contentRich).map((spec) => [
      spec.figureId,
      resolveQuestionnaireFigure(spec, context),
    ]),
  );
}

export function toPublicQuestionnaireReport(
  record: PublicQuestionnaireReportPageRecord,
): PublicQuestionnaireReportDto {
  return parseOutput(
    {
      ...toPublicQuestionnaireReportTeaser(record),
      questionnaireTitle: record.questionnaire.title,
      contentRich: record.contentRich,
      publishedAt: record.publishedAt?.toISOString() ?? null,
      figures: resolveFigures(record),
    },
    publicQuestionnaireReportDtoSchema,
  );
}

export const publicQuestionnaireReportsService = {
  async getPublishedByQuestionnaireSlug(slug: string) {
    const record = await publicQuestionnaireReportsRepository.getPublishedByQuestionnaireSlug(slug);
    return record ? toPublicQuestionnaireReport(record) : null;
  },
  async getPreviewByQuestionnaireId(questionnaireId: string) {
    const record =
      await publicQuestionnaireReportsRepository.getPreviewByQuestionnaireId(questionnaireId);
    return record ? toPublicQuestionnaireReport(record) : null;
  },
  async getPublishedTeasersByQuestionnaireIds(questionnaireIds: string[]) {
    const records =
      await publicQuestionnaireReportsRepository.getPublishedTeasersByQuestionnaireIds(
        questionnaireIds,
      );
    return records.map((record) =>
      parseOutput(
        toPublicQuestionnaireReportTeaser(record),
        publicQuestionnaireReportTeaserDtoSchema,
      ),
    );
  },
};
