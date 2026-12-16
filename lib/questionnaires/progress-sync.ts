import { normalizeAnswersForSubmission } from "@/lib/questionnaires/flow";

import type { QuestionnaireAnswerValues, QuestionnaireFlowStop } from "@/lib/questionnaires/flow";
import type { QuestionnaireDefinition } from "@/lib/server/modules/questionnaires/schema/definition";

export const QUESTIONNAIRE_PROGRESS_DEBOUNCE_MS = 3000;

export type QuestionnaireProgressPayload = {
  questionnaireId: string;
  answers: QuestionnaireAnswerValues;
  stepIndex: number;
  restart: boolean;
};

export function toQuestionnaireProgressStepIndex(
  definition: QuestionnaireDefinition,
  stop: QuestionnaireFlowStop,
): number {
  return stop === "review" ? definition.steps.length : stop;
}

export function createQuestionnaireProgressPayload(
  questionnaireId: string,
  definition: QuestionnaireDefinition,
  answers: QuestionnaireAnswerValues,
  stop: QuestionnaireFlowStop,
  restart = false,
): QuestionnaireProgressPayload {
  return {
    questionnaireId,
    answers: normalizeAnswersForSubmission(definition, answers),
    stepIndex: toQuestionnaireProgressStepIndex(definition, stop),
    restart,
  };
}

export function getQuestionnaireProgressPayloadKey(payload: QuestionnaireProgressPayload): string {
  return JSON.stringify([payload.questionnaireId, payload.stepIndex, payload.answers]);
}

export function shouldSendQuestionnaireProgress(
  payload: QuestionnaireProgressPayload,
  lastSentKey: string | null,
): boolean {
  return payload.restart || getQuestionnaireProgressPayloadKey(payload) !== lastSentKey;
}
