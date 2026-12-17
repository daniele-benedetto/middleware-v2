import { z } from "zod";

import {
  questionnaireFigureSpecSchema,
  questionnaireKeyFiguresSchema,
} from "@/lib/questionnaire-reports/figure-spec";
import { issueTitleStyledSchema } from "@/lib/server/modules/issues/schema";
import { questionnaireHomeVariantSchema } from "@/lib/server/modules/questionnaires/schema";

import type { QuestionnaireReportStatus } from "@/lib/generated/prisma/enums";

export const questionnaireReportStatusSchema = z.enum([
  "DRAFT",
  "PUBLISHED",
  "ARCHIVED",
] satisfies QuestionnaireReportStatus[]);

export const saveQuestionnaireReportInputSchema = z.object({
  title: z.string().trim().min(1).max(200),
  titleStyled: issueTitleStyledSchema.nullable().default(null),
  lede: z.string().trim().max(600).nullable().default(null),
  contentRich: z.unknown(),
  keyFigures: questionnaireKeyFiguresSchema.default([]),
  homeVariant: questionnaireHomeVariantSchema.default("black"),
});

export const questionnaireReportIdInputSchema = z.object({
  questionnaireId: z.string().uuid(),
});

export const previewQuestionnaireFigureInputSchema = questionnaireReportIdInputSchema.extend({
  spec: questionnaireFigureSpecSchema,
});

export type SaveQuestionnaireReportInput = z.infer<typeof saveQuestionnaireReportInputSchema>;
export type QuestionnaireReportStatusValue = z.infer<typeof questionnaireReportStatusSchema>;
