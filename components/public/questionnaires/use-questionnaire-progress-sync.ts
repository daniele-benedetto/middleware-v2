"use client";

import { useCallback, useEffect, useRef } from "react";

import {
  QUESTIONNAIRE_PROGRESS_DEBOUNCE_MS,
  createQuestionnaireProgressPayload,
  getQuestionnaireProgressPayloadKey,
  shouldSendQuestionnaireProgress,
  toQuestionnaireProgressStepIndex,
} from "@/lib/questionnaires/progress-sync";
import { getKeepaliveTrpcClient } from "@/lib/trpc/keepalive-client";

import type { QuestionnaireAnswerValues, QuestionnaireFlowStop } from "@/lib/questionnaires/flow";
import type { QuestionnaireProgressPayload } from "@/lib/questionnaires/progress-sync";
import type { QuestionnaireDefinition } from "@/lib/server/modules/questionnaires/schema/definition";

type QuestionnaireProgressSyncOptions = {
  questionnaireId: string;
  definition: QuestionnaireDefinition;
  answers: QuestionnaireAnswerValues;
  stop: QuestionnaireFlowStop;
  active: boolean;
};

function sendProgress(payload: QuestionnaireProgressPayload) {
  void getKeepaliveTrpcClient()
    .public.questionnaires.saveProgress.mutate(payload)
    .catch(() => undefined);
}

export function useQuestionnaireProgressSync({
  questionnaireId,
  definition,
  answers,
  stop,
  active,
}: QuestionnaireProgressSyncOptions) {
  const pending = useRef<QuestionnaireProgressPayload | null>(null);
  const lastSentKey = useRef<string | null>(null);
  const lastStepIndex = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stepIndex = toQuestionnaireProgressStepIndex(definition, stop);

  const clearTimer = useCallback(() => {
    if (timer.current === null) return;
    clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const send = useCallback((payload: QuestionnaireProgressPayload) => {
    if (!shouldSendQuestionnaireProgress(payload, lastSentKey.current)) return;
    lastSentKey.current = getQuestionnaireProgressPayloadKey(payload);
    sendProgress(payload);
  }, []);

  const flush = useCallback(() => {
    clearTimer();
    if (pending.current) send(pending.current);
  }, [clearTimer, send]);

  const cancel = useCallback(() => {
    clearTimer();
    pending.current = null;
  }, [clearTimer]);

  const restart = useCallback(
    (target: QuestionnaireFlowStop) => {
      cancel();
      send(createQuestionnaireProgressPayload(questionnaireId, definition, {}, target, true));
    },
    [cancel, send, questionnaireId, definition],
  );

  useEffect(() => {
    if (!active) {
      flush();
      pending.current = null;
      lastStepIndex.current = null;
      return;
    }
    pending.current = createQuestionnaireProgressPayload(
      questionnaireId,
      definition,
      answers,
      stepIndex,
    );
    if (lastStepIndex.current !== stepIndex) {
      lastStepIndex.current = stepIndex;
      flush();
      return;
    }
    clearTimer();
    timer.current = setTimeout(flush, QUESTIONNAIRE_PROGRESS_DEBOUNCE_MS);
  }, [active, answers, stepIndex, questionnaireId, definition, clearTimer, flush]);

  useEffect(() => {
    const flushWhenHidden = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", flushWhenHidden);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", flushWhenHidden);
      flush();
    };
  }, [flush]);

  return { cancel, restart };
}
