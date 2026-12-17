import { z } from "zod";

import { issueTitleStyledSchema } from "@/lib/server/modules/issues/schema";
import { questionnaireHomeVariantSchema } from "@/lib/server/modules/questionnaires/schema";

export const QUESTIONNAIRE_INVITE_PREVIEW_OPTION_LIMIT = 4;

export const publicQuestionnaireInviteQuestionDtoSchema = z.object({
  label: z.string(),
  selection: z.enum(["single", "multiple"]),
  options: z.array(z.string()).min(1).max(QUESTIONNAIRE_INVITE_PREVIEW_OPTION_LIMIT),
  moreOptionsCount: z.number().int().nonnegative(),
});

export const publicQuestionnaireInviteDtoSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  titleStyled: issueTitleStyledSchema.nullable(),
  slug: z.string(),
  description: z.string().nullable(),
  homeVariant: questionnaireHomeVariantSchema,
  estimatedMinutes: z.number().int().min(1),
  firstQuestion: publicQuestionnaireInviteQuestionDtoSchema.nullable(),
});

export type PublicQuestionnaireInviteQuestionDto = z.infer<
  typeof publicQuestionnaireInviteQuestionDtoSchema
>;
export type PublicQuestionnaireInviteDto = z.infer<typeof publicQuestionnaireInviteDtoSchema>;
