import "server-only";

import { prisma } from "@/lib/prisma";

import type { Prisma } from "@/lib/generated/prisma/client";

const PUBLIC_REPORT_BASE_SELECT = {
  id: true,
  questionnaireId: true,
  title: true,
  titleStyled: true,
  lede: true,
  contentRich: true,
  keyFigures: true,
  homeVariant: true,
  publishedAt: true,
} as const satisfies Prisma.QuestionnaireReportSelect;

const PUBLIC_REPORT_PAGE_SELECT = {
  ...PUBLIC_REPORT_BASE_SELECT,
  questionnaire: {
    select: {
      slug: true,
      title: true,
      definition: true,
      responses: { select: { answers: true } },
    },
  },
} as const satisfies Prisma.QuestionnaireReportSelect;

const PUBLIC_REPORT_TEASER_SELECT = {
  ...PUBLIC_REPORT_BASE_SELECT,
  questionnaire: { select: { slug: true } },
} as const satisfies Prisma.QuestionnaireReportSelect;

const PUBLISHED_WHERE = {
  status: "PUBLISHED",
  questionnaire: { status: "CLOSED" },
} as const satisfies Prisma.QuestionnaireReportWhereInput;

export type PublicQuestionnaireReportPageRecord = Prisma.QuestionnaireReportGetPayload<{
  select: typeof PUBLIC_REPORT_PAGE_SELECT;
}>;

export type PublicQuestionnaireReportTeaserRecord = Prisma.QuestionnaireReportGetPayload<{
  select: typeof PUBLIC_REPORT_TEASER_SELECT;
}>;

export const publicQuestionnaireReportsRepository = {
  getPublishedByQuestionnaireSlug(slug: string) {
    return prisma.questionnaireReport.findFirst({
      where: { ...PUBLISHED_WHERE, questionnaire: { ...PUBLISHED_WHERE.questionnaire, slug } },
      select: PUBLIC_REPORT_PAGE_SELECT,
    });
  },
  getPreviewByQuestionnaireId(questionnaireId: string) {
    return prisma.questionnaireReport.findUnique({
      where: { questionnaireId },
      select: PUBLIC_REPORT_PAGE_SELECT,
    });
  },
  getPublishedTeasersByQuestionnaireIds(questionnaireIds: string[]) {
    if (questionnaireIds.length === 0) return Promise.resolve([]);
    return prisma.questionnaireReport.findMany({
      where: { ...PUBLISHED_WHERE, questionnaireId: { in: questionnaireIds } },
      select: PUBLIC_REPORT_TEASER_SELECT,
    });
  },
  listPublishedSlugs() {
    return prisma.questionnaireReport.findMany({
      where: PUBLISHED_WHERE,
      select: { publishedAt: true, updatedAt: true, questionnaire: { select: { slug: true } } },
    });
  },
};
