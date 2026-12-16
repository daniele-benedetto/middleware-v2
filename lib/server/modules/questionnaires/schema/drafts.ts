import { z } from "zod";

import {
  QUESTIONNAIRE_PARTIAL_ANSWERS_MAX_KEYS,
  QUESTIONNAIRE_PARTIAL_ANSWERS_MAX_BYTES,
  getQuestionnairePartialAnswersSize,
} from "@/lib/server/modules/questionnaires/schema/partial-answers";

export const QUESTIONNAIRE_PROGRESS_MAX_STEP_INDEX = 1000;

const QUESTIONNAIRE_PROGRESS_RAW_MAX_BYTES = QUESTIONNAIRE_PARTIAL_ANSWERS_MAX_BYTES * 2;

export const publicQuestionnaireProgressInputSchema = z.object({
  questionnaireId: z.string().uuid(),
  answers: z
    .record(z.string(), z.unknown())
    .refine((answers) => Object.keys(answers).length <= QUESTIONNAIRE_PARTIAL_ANSWERS_MAX_KEYS, {
      message: "Too many answers",
    })
    .refine(
      (answers) =>
        getQuestionnairePartialAnswersSize(answers) <= QUESTIONNAIRE_PROGRESS_RAW_MAX_BYTES,
      { message: "Answers payload is too large" },
    ),
  stepIndex: z.number().int().min(0).max(QUESTIONNAIRE_PROGRESS_MAX_STEP_INDEX),
  restart: z.boolean().default(false),
});

export const questionnaireDraftIdInputSchema = z.object({
  id: z.string().uuid(),
  questionnaireId: z.string().uuid(),
});

export type PublicQuestionnaireProgressInput = z.infer<
  typeof publicQuestionnaireProgressInputSchema
>;

export const QUESTIONNAIRE_DRAFT_ACTIVITY_FILTERS = [
  "all",
  "active24h",
  "idle1d",
  "idle7d",
  "idle30d",
] as const;

export const questionnaireDraftsFilterSchema = z.object({
  activity: z.enum(QUESTIONNAIRE_DRAFT_ACTIVITY_FILTERS).default("all"),
  minStepIndex: z.number().int().min(0).max(QUESTIONNAIRE_PROGRESS_MAX_STEP_INDEX).default(0),
  answeredOnly: z.boolean().default(false),
});

export const questionnaireDraftsFilterInputSchema = z.object({
  questionnaireId: z.string().uuid(),
  filter: questionnaireDraftsFilterSchema.default({
    activity: "all",
    minStepIndex: 0,
    answeredOnly: false,
  }),
});

export type QuestionnaireDraftActivityFilter =
  (typeof QUESTIONNAIRE_DRAFT_ACTIVITY_FILTERS)[number];
export type QuestionnaireDraftsFilter = z.infer<typeof questionnaireDraftsFilterSchema>;
