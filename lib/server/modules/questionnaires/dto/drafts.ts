import { z } from "zod";

import { questionnaireDefinitionSchema } from "@/lib/server/modules/questionnaires/schema";

export const publicQuestionnaireProgressDtoSchema = z.object({ saved: z.boolean() });

export const questionnaireDraftListItemDtoSchema = z.object({
  id: z.string().uuid(),
  answeredCount: z.number().int().nonnegative(),
  totalCount: z.number().int().nonnegative(),
  currentStepIndex: z.number().int().nonnegative(),
  furthestStepIndex: z.number().int().nonnegative(),
  startedAt: z.string(),
  lastSeenAt: z.string(),
});
export const questionnaireDraftsListDtoSchema = z.array(questionnaireDraftListItemDtoSchema);

export const questionnaireDraftDetailDtoSchema = questionnaireDraftListItemDtoSchema.extend({
  questionnaireId: z.string().uuid(),
  definition: questionnaireDefinitionSchema,
  answers: z.record(z.string(), z.unknown()),
});

export const questionnaireDraftsOverviewDtoSchema = z.object({
  filtered: z.boolean(),
  draftCount: z.number().int().nonnegative(),
  totalDraftCount: z.number().int().nonnegative(),
  responseCount: z.number().int().nonnegative(),
  steps: z.array(
    z.object({
      stepIndex: z.number().int().nonnegative(),
      title: z.string(),
      isReview: z.boolean(),
      stoppedCount: z.number().int().nonnegative(),
      reachedCount: z.number().int().nonnegative(),
    }),
  ),
});

export const questionnaireDraftsDeleteDtoSchema = z.object({
  deletedCount: z.number().int().nonnegative(),
});

export const questionnaireDraftsCsvDtoSchema = z.object({
  filename: z.string().min(1),
  content: z.string(),
});

export type QuestionnaireDraftsOverviewDto = z.infer<typeof questionnaireDraftsOverviewDtoSchema>;
