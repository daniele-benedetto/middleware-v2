import { z } from "zod";

import { questionnaireKeyFiguresSchema } from "@/lib/questionnaire-reports/figure-spec";
import { issueTitleStyledSchema } from "@/lib/server/modules/issues/schema";
import { questionnaireResolvedFigureSchema } from "@/lib/server/modules/questionnaire-reports/dto/figure-data";
import { questionnaireHomeVariantSchema } from "@/lib/server/modules/questionnaires/schema";

export const publicQuestionnaireReportTeaserDtoSchema = z.object({
  id: z.string().uuid(),
  questionnaireId: z.string().uuid(),
  questionnaireSlug: z.string(),
  title: z.string(),
  titleStyled: issueTitleStyledSchema.nullable(),
  lede: z.string().nullable(),
  href: z.string(),
  readingMinutes: z.number().int().min(1),
  homeVariant: questionnaireHomeVariantSchema,
  keyFigures: questionnaireKeyFiguresSchema,
});

export const publicQuestionnaireReportDtoSchema = publicQuestionnaireReportTeaserDtoSchema.extend({
  questionnaireTitle: z.string(),
  contentRich: z.unknown(),
  publishedAt: z.string().nullable(),
  figures: z.record(z.string(), questionnaireResolvedFigureSchema),
});

export type PublicQuestionnaireReportTeaserDto = z.infer<
  typeof publicQuestionnaireReportTeaserDtoSchema
>;
export type PublicQuestionnaireReportDto = z.infer<typeof publicQuestionnaireReportDtoSchema>;
