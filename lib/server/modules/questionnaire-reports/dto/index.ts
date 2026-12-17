import { z } from "zod";

import { questionnaireKeyFiguresSchema } from "@/lib/questionnaire-reports/figure-spec";
import { issueTitleStyledSchema } from "@/lib/server/modules/issues/schema";
import { questionnaireReportStatusSchema } from "@/lib/server/modules/questionnaire-reports/schema";
import { questionnaireHomeVariantSchema } from "@/lib/server/modules/questionnaires/schema";

export const questionnaireReportDtoSchema = z.object({
  id: z.string().uuid(),
  questionnaireId: z.string().uuid(),
  title: z.string(),
  titleStyled: issueTitleStyledSchema.nullable(),
  lede: z.string().nullable(),
  contentRich: z.unknown(),
  keyFigures: questionnaireKeyFiguresSchema,
  homeVariant: questionnaireHomeVariantSchema,
  status: questionnaireReportStatusSchema,
  publishedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const questionnaireReportEditorDtoSchema = z.object({
  questionnaire: z.object({
    id: z.string().uuid(),
    title: z.string(),
    slug: z.string(),
    status: z.enum(["DRAFT", "PUBLISHED", "CLOSED", "ARCHIVED"]),
  }),
  report: questionnaireReportDtoSchema.nullable(),
});

const figureFieldOptionSchema = z.object({ id: z.string(), label: z.string() });

export const questionnaireFigureFieldDtoSchema = z.object({
  id: z.string().uuid(),
  label: z.string(),
  stepTitle: z.string().nullable(),
  type: z.string(),
  options: z.array(figureFieldOptionSchema),
  suggestedNote: z.string(),
});

export const questionnaireFigureFieldsDtoSchema = z.array(questionnaireFigureFieldDtoSchema);

export type QuestionnaireReportDto = z.infer<typeof questionnaireReportDtoSchema>;
export type QuestionnaireReportEditorDto = z.infer<typeof questionnaireReportEditorDtoSchema>;
export type QuestionnaireFigureFieldDto = z.infer<typeof questionnaireFigureFieldDtoSchema>;
