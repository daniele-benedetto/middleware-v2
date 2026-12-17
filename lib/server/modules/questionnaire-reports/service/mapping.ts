import "server-only";

import {
  collectQuestionnaireFigureSpecs,
  questionnaireKeyFiguresSchema,
} from "@/lib/questionnaire-reports/figure-spec";
import { getQuestionnaireReportHref } from "@/lib/questionnaire-reports/href";
import { extractPlainText } from "@/lib/rich-text/plain-text";
import { issueTitleStyledSchema } from "@/lib/server/modules/issues/schema";
import { questionnaireHomeVariantSchema } from "@/lib/server/modules/questionnaires/schema";

import type { QuestionnaireReportDto } from "@/lib/server/modules/questionnaire-reports/dto";
import type { PublicQuestionnaireReportTeaserDto } from "@/lib/server/modules/questionnaire-reports/dto/public";
import type { QuestionnaireReportRecord } from "@/lib/server/modules/questionnaire-reports/repository";

const WORDS_PER_MINUTE = 200;
const SECONDS_PER_FIGURE = 30;

export function parseReportTitleStyled(value: unknown) {
  const result = issueTitleStyledSchema.nullable().safeParse(value ?? null);
  return result.success ? result.data : null;
}

export function parseReportKeyFigures(value: unknown) {
  const result = questionnaireKeyFiguresSchema.safeParse(value);
  return result.success ? result.data : [];
}

export function parseReportHomeVariant(value: unknown) {
  const result = questionnaireHomeVariantSchema.safeParse(value);
  return result.success ? result.data : "black";
}

function countWords(value: string | null | undefined) {
  return value ? value.split(/\s+/).filter(Boolean).length : 0;
}

export function estimateReportReadingMinutes(contentRich: unknown, lede: string | null) {
  const words = countWords(extractPlainText(contentRich)) + countWords(lede);
  const figureSeconds = collectQuestionnaireFigureSpecs(contentRich).length * SECONDS_PER_FIGURE;
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE + figureSeconds / 60));
}

export function toQuestionnaireReportDto(
  record: QuestionnaireReportRecord,
): QuestionnaireReportDto {
  return {
    id: record.id,
    questionnaireId: record.questionnaireId,
    title: record.title,
    titleStyled: parseReportTitleStyled(record.titleStyled),
    lede: record.lede,
    contentRich: record.contentRich,
    keyFigures: parseReportKeyFigures(record.keyFigures),
    homeVariant: parseReportHomeVariant(record.homeVariant),
    status: record.status,
    publishedAt: record.publishedAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

type TeaserSource = {
  id: string;
  questionnaireId: string;
  title: string;
  titleStyled: unknown;
  lede: string | null;
  contentRich: unknown;
  keyFigures: unknown;
  homeVariant: string;
  questionnaire: { slug: string };
};

export function toPublicQuestionnaireReportTeaser(
  record: TeaserSource,
): PublicQuestionnaireReportTeaserDto {
  return {
    id: record.id,
    questionnaireId: record.questionnaireId,
    questionnaireSlug: record.questionnaire.slug,
    title: record.title,
    titleStyled: parseReportTitleStyled(record.titleStyled),
    lede: record.lede,
    href: getQuestionnaireReportHref(record.questionnaire.slug),
    readingMinutes: estimateReportReadingMinutes(record.contentRich, record.lede),
    homeVariant: parseReportHomeVariant(record.homeVariant),
    keyFigures: parseReportKeyFigures(record.keyFigures),
  };
}
