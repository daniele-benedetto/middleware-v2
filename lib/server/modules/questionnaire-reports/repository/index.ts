import "server-only";

import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";

import type { QuestionnaireReportStatus } from "@/lib/generated/prisma/enums";
import type { SaveQuestionnaireReportInput } from "@/lib/server/modules/questionnaire-reports/schema";

const REPORT_SELECT = {
  id: true,
  questionnaireId: true,
  title: true,
  titleStyled: true,
  lede: true,
  contentRich: true,
  keyFigures: true,
  homeVariant: true,
  status: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.QuestionnaireReportSelect;

const QUESTIONNAIRE_SUMMARY_SELECT = {
  id: true,
  title: true,
  slug: true,
  status: true,
} as const satisfies Prisma.QuestionnaireSelect;

function toJsonInput(value: unknown) {
  return value === null || value === undefined ? Prisma.JsonNull : (value as Prisma.InputJsonValue);
}

function toPersist(input: SaveQuestionnaireReportInput) {
  return {
    title: input.title,
    titleStyled: toJsonInput(input.titleStyled),
    lede: input.lede,
    contentRich: (input.contentRich ?? { type: "doc", content: [] }) as Prisma.InputJsonValue,
    keyFigures: input.keyFigures as Prisma.InputJsonValue,
    homeVariant: input.homeVariant,
  };
}

export type QuestionnaireReportRecord = Prisma.QuestionnaireReportGetPayload<{
  select: typeof REPORT_SELECT;
}>;

export const questionnaireReportsRepository = {
  getQuestionnaireSummary(questionnaireId: string) {
    return prisma.questionnaire.findUnique({
      where: { id: questionnaireId },
      select: QUESTIONNAIRE_SUMMARY_SELECT,
    });
  },
  getByQuestionnaireId(questionnaireId: string) {
    return prisma.questionnaireReport.findUnique({
      where: { questionnaireId },
      select: REPORT_SELECT,
    });
  },
  getQuestionnaireForFigures(questionnaireId: string) {
    return prisma.questionnaire.findUnique({
      where: { id: questionnaireId },
      select: { definition: true, responses: { select: { answers: true } } },
    });
  },
  save(questionnaireId: string, input: SaveQuestionnaireReportInput) {
    const data = toPersist(input);
    return prisma.questionnaireReport.upsert({
      where: { questionnaireId },
      create: { questionnaireId, ...data },
      update: data,
      select: REPORT_SELECT,
    });
  },
  setStatus(questionnaireId: string, status: QuestionnaireReportStatus, publishedAt: Date | null) {
    return prisma.questionnaireReport.update({
      where: { questionnaireId },
      data: { status, publishedAt },
      select: REPORT_SELECT,
    });
  },
  delete(questionnaireId: string) {
    return prisma.questionnaireReport.delete({ where: { questionnaireId } });
  },
};
