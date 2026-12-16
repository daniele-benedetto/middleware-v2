import "server-only";

import { getQuestionnaireProgress } from "@/lib/questionnaires/flow";
import {
  questionnaireResponsesRepository,
  questionnairesRepository,
} from "@/lib/server/modules/questionnaires/repository";
import { questionnaireDraftsRepository } from "@/lib/server/modules/questionnaires/repository/drafts";
import { questionnaireDefinitionSchema } from "@/lib/server/modules/questionnaires/schema";
import {
  QUESTIONNAIRE_PARTIAL_ANSWERS_MAX_BYTES,
  getQuestionnairePartialAnswersSize,
  sanitizeQuestionnairePartialAnswers,
} from "@/lib/server/modules/questionnaires/schema/partial-answers";

import type { QuestionnaireDraftProgressWrite } from "@/lib/server/modules/questionnaires/repository/drafts";
import type { QuestionnaireDefinition } from "@/lib/server/modules/questionnaires/schema";

export type SaveQuestionnaireProgressInput = {
  questionnaireId: string;
  anonymousTokenHash: string;
  answers: Record<string, unknown>;
  stepIndex: number;
  restart: boolean;
};

export type SaveQuestionnaireProgressResult = { saved: boolean };

export type QuestionnaireDraftsServiceRepositories = {
  getQuestionnaire: (
    id: string,
  ) => Promise<{ id: string; status: string; definition: unknown } | null>;
  hasResponse: (questionnaireId: string, anonymousTokenHash: string) => Promise<boolean>;
  upsertProgress: (input: QuestionnaireDraftProgressWrite) => Promise<boolean>;
};

const notSaved: SaveQuestionnaireProgressResult = { saved: false };

export function clampQuestionnaireStepIndex(
  definition: QuestionnaireDefinition,
  stepIndex: number,
) {
  return Math.min(Math.max(0, Math.trunc(stepIndex)), definition.steps.length);
}

export function createQuestionnaireDraftsService(
  repositories: QuestionnaireDraftsServiceRepositories = {
    getQuestionnaire: questionnairesRepository.getForAggregation,
    hasResponse: questionnaireResponsesRepository.hasResponse,
    upsertProgress: questionnaireDraftsRepository.upsertProgress,
  },
) {
  return {
    async saveProgress(
      input: SaveQuestionnaireProgressInput,
    ): Promise<SaveQuestionnaireProgressResult> {
      const questionnaire = await repositories.getQuestionnaire(input.questionnaireId);
      if (!questionnaire || questionnaire.status !== "PUBLISHED") return notSaved;

      const parsedDefinition = questionnaireDefinitionSchema.safeParse(questionnaire.definition);
      if (!parsedDefinition.success) return notSaved;
      const definition = parsedDefinition.data;

      if (await repositories.hasResponse(questionnaire.id, input.anonymousTokenHash)) {
        return notSaved;
      }

      const answers = sanitizeQuestionnairePartialAnswers(definition, input.answers);
      if (getQuestionnairePartialAnswersSize(answers) > QUESTIONNAIRE_PARTIAL_ANSWERS_MAX_BYTES) {
        return notSaved;
      }

      const progress = getQuestionnaireProgress(definition, answers);
      const saved = await repositories.upsertProgress({
        questionnaireId: questionnaire.id,
        anonymousTokenHash: input.anonymousTokenHash,
        answers,
        answeredCount: progress.answered,
        totalCount: progress.total,
        stepIndex: clampQuestionnaireStepIndex(definition, input.stepIndex),
        restart: input.restart,
      });
      return { saved };
    },
  };
}

export const questionnaireDraftsService = createQuestionnaireDraftsService();
