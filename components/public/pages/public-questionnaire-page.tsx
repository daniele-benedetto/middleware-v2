"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

import { PublicLink } from "@/components/public/public-link";
import { focusNextControlOnEnter } from "@/components/public/questionnaires/focus-next-control";
import { QuestionnaireFlowActions } from "@/components/public/questionnaires/questionnaire-flow-actions";
import { QuestionnaireIntro } from "@/components/public/questionnaires/questionnaire-intro";
import { QuestionnaireProgressHeader } from "@/components/public/questionnaires/questionnaire-progress-header";
import { QuestionnaireReview } from "@/components/public/questionnaires/questionnaire-review";
import { QuestionnaireStepForm } from "@/components/public/questionnaires/questionnaire-step-form";
import { QuestionnaireThankYou } from "@/components/public/questionnaires/questionnaire-thank-you";
import {
  isSafeHref,
  questionnaireColumnClass,
  questionnaireHeadingId,
} from "@/components/public/questionnaires/questionnaire-ui";
import { useQuestionnaireDraft } from "@/components/public/questionnaires/use-questionnaire-draft";
import {
  questionnaireHistory,
  useQuestionnaireHistoryTraversal,
} from "@/components/public/questionnaires/use-questionnaire-history";
import { useQuestionnaireProgressSync } from "@/components/public/questionnaires/use-questionnaire-progress-sync";
import { PublicSystemScreen } from "@/components/public/system-screen";
import { i18n } from "@/lib/i18n/public";
import {
  getFirstInvalidStepIndex,
  getQuestionnaireEarlyEnd,
  getQuestionnaireReviewSections,
  getResumeStop,
  getStepAnswerErrors,
  getVisibleQuestionnaireSteps,
  normalizeAnswersForSubmission,
} from "@/lib/questionnaires/flow";
import { trpc } from "@/lib/trpc/react";
import { cn } from "@/lib/utils";

import type { QuestionnaireResponderStatus } from "@/lib/public/server/questionnaire-responder";
import type {
  QuestionnaireAnswerError,
  QuestionnaireAnswerValues,
  QuestionnaireDraftSnapshot,
  QuestionnaireFlowStop,
} from "@/lib/questionnaires/flow";
import type { PublicQuestionnaireDto } from "@/lib/server/modules/questionnaires/dto/public";

type QuestionnairePhase =
  | "intro"
  | "form"
  | "ended-early"
  | "submitted"
  | "already-submitted"
  | "closed";
type FieldErrors = Record<string, QuestionnaireAnswerError>;

function getTrpcErrorCode(error: unknown) {
  if (!error || typeof error !== "object" || !("data" in error)) return null;
  const data = error.data;
  if (typeof data !== "object" || data === null || !("code" in data)) return null;
  return typeof data.code === "string" ? data.code : null;
}

function isClosedError(error: unknown) {
  if (!error || typeof error !== "object" || !("data" in error)) return false;
  const data = error.data;
  if (!data || typeof data !== "object" || !("details" in data)) return false;
  const details = data.details;
  return (
    typeof details === "object" &&
    details !== null &&
    "reason" in details &&
    details.reason === "CLOSED"
  );
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function PublicQuestionnairePage({
  questionnaire,
  responder,
}: {
  questionnaire: PublicQuestionnaireDto;
  responder: QuestionnaireResponderStatus;
}) {
  const { definition } = questionnaire;
  const text = i18n.public.questionnaire;
  const [phase, setPhase] = useState<QuestionnairePhase>("intro");
  const [stop, setStop] = useState<QuestionnaireFlowStop>(0);
  const [editing, setEditing] = useState(false);
  const [started, setStarted] = useState(false);
  const [answers, setAnswersState] = useState<QuestionnaireAnswerValues>({});
  const answersRef = useRef(answers);
  const setAnswers = (nextAnswers: QuestionnaireAnswerValues) => {
    answersRef.current = nextAnswers;
    setAnswersState(nextAnswers);
  };
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const pageId = useId();
  const draftDiscarded = useRef(false);
  const finished = useRef(false);
  const submit = trpc.public.questionnaires.submit.useMutation();
  const draft = useQuestionnaireDraft(questionnaire.id, definition.version);
  const { clear: clearDraft, isHydrated: isDraftHydrated } = draft;
  const responderStatus = trpc.public.questionnaires.status.useQuery(
    { questionnaireId: questionnaire.id },
    {
      enabled: !questionnaire.isClosed,
      initialData: { hasResponded: responder.hasResponded },
      staleTime: responder.isKnown ? Number.POSITIVE_INFINITY : 0,
    },
  );
  const hasResponded = responderStatus.data?.hasResponded === true;
  const progressSync = useQuestionnaireProgressSync({
    questionnaireId: questionnaire.id,
    definition,
    answers,
    stop,
    active: phase === "form" && !hasResponded,
  });

  const visibleSteps = useMemo(
    () => getVisibleQuestionnaireSteps(definition, answers),
    [definition, answers],
  );
  const earlyEnd = useMemo(
    () => getQuestionnaireEarlyEnd(definition, answers),
    [definition, answers],
  );
  const position =
    stop === "review" ? -1 : visibleSteps.findIndex(({ stepIndex }) => stepIndex === stop);
  const currentStep = position === -1 ? null : visibleSteps[position];
  const previousStep = currentStep ? visibleSteps[position - 1] : visibleSteps.at(-1);

  const completionHref = isSafeHref(definition.copy.completionCtaHref)
    ? definition.copy.completionCtaHref
    : "/";
  const completionLabel = definition.copy.completionCtaLabel || text.defaultCompletionCta;
  const hasFieldErrors = Object.keys(fieldErrors).length > 0;
  const errorSummary = !hasFieldErrors
    ? null
    : Object.values(fieldErrors).some((error) => error.message === text.validation.required)
      ? definition.copy.requiredFieldsMessage || text.validation.summary
      : text.validation.summary;

  const toDraftStepIndex = (target: QuestionnaireFlowStop) =>
    target === "review" ? definition.steps.length : target;

  useEffect(() => {
    if (phase !== "form") return;
    document.getElementById(questionnaireHeadingId)?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }, [phase, stop]);

  const shouldDiscardDraft = questionnaire.isClosed || hasResponded;
  useEffect(() => {
    if (!shouldDiscardDraft || !isDraftHydrated || draftDiscarded.current) return;
    draftDiscarded.current = true;
    clearDraft();
  }, [shouldDiscardDraft, isDraftHydrated, clearDraft]);

  const showStop = (target: QuestionnaireFlowStop, nextEditing: boolean) => {
    setStop(target);
    setEditing(nextEditing && target !== "review");
    setPhase("form");
    setFieldErrors({});
    setSubmitError(null);
  };

  const goTo = (target: QuestionnaireFlowStop, nextEditing = false) => {
    questionnaireHistory.push(target, nextEditing);
    showStop(target, nextEditing);
    draft.persist(answers, toDraftStepIndex(target));
  };

  const goBackTo = (target: QuestionnaireFlowStop, nextEditing = false) => {
    if (questionnaireHistory.isPrevious(target)) {
      questionnaireHistory.back();
      return;
    }
    questionnaireHistory.replace(target, nextEditing);
    showStop(target, nextEditing);
    draft.persist(answers, toDraftStepIndex(target));
  };

  useQuestionnaireHistoryTraversal((entry) => {
    if (finished.current) return;
    if (!started || !entry || entry.stop === "intro") {
      setPhase("intro");
      return;
    }
    const target = getResumeStop(definition, {
      answers,
      stepIndex: toDraftStepIndex(entry.stop),
    });
    const nextEditing = entry.editing && target !== "review";
    if (target !== entry.stop) questionnaireHistory.replace(target, nextEditing);
    showStop(target, nextEditing);
    draft.persist(answers, toDraftStepIndex(target));
  });

  const getStopReplacingHiddenStep = (nextAnswers: QuestionnaireAnswerValues) => {
    if (stop === "review") return null;
    const stillVisible = getVisibleQuestionnaireSteps(definition, nextAnswers).some(
      ({ stepIndex }) => stepIndex === stop,
    );
    return stillVisible
      ? null
      : getResumeStop(definition, { answers: nextAnswers, stepIndex: stop });
  };

  const updateAnswer = (id: string, value: unknown) => {
    const nextAnswers = { ...answersRef.current, [id]: value };
    setAnswers(nextAnswers);
    setFieldErrors((current) => {
      if (!current[id]) return current;
      const { [id]: _error, ...rest } = current;
      return rest;
    });
    setSubmitError(null);

    const replacement = getStopReplacingHiddenStep(nextAnswers);
    if (replacement === null) {
      draft.persist(nextAnswers, toDraftStepIndex(stop));
      return;
    }
    const nextEditing = editing && replacement !== "review";
    questionnaireHistory.replace(replacement, nextEditing);
    showStop(replacement, nextEditing);
    draft.persist(nextAnswers, toDraftStepIndex(replacement));
  };

  const start = (restoreDraft: boolean) => {
    const emptySnapshot: QuestionnaireDraftSnapshot = { answers: {}, stepIndex: 0 };
    const snapshot = !restoreDraft
      ? emptySnapshot
      : started
        ? { answers, stepIndex: toDraftStepIndex(stop) }
        : (draft.restoredDraft ?? emptySnapshot);
    if (!restoreDraft) draft.clear();

    const target = getResumeStop(definition, snapshot);
    if (!restoreDraft) progressSync.restart(target);
    setAnswers(snapshot.answers);
    setStarted(true);
    questionnaireHistory.push(target);
    showStop(target, false);
  };

  const focusFirstInvalidField = (errors: FieldErrors) => {
    const firstInvalidField = currentStep?.fields.find((field) => errors[field.id]);
    if (!firstInvalidField) return;
    const inputId = `question-${firstInvalidField.id}`;
    const targetId =
      errors[firstInvalidField.id].target === "other" ? `${inputId}-other-text` : inputId;
    window.requestAnimationFrame(() => {
      const target =
        document.getElementById(targetId) ??
        document.querySelector<HTMLElement>(`[name="${firstInvalidField.id}"]`);
      target?.focus();
      target?.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
        block: "center",
      });
    });
  };

  const validateCurrentStep = () => {
    if (!currentStep) return true;
    const errors = getStepAnswerErrors(definition, currentStep.step, answers);
    setFieldErrors(errors);
    setSubmitError(null);
    if (Object.keys(errors).length === 0) return true;
    focusFirstInvalidField(errors);
    return false;
  };

  const goToReview = () => {
    const blockingIndex = getFirstInvalidStepIndex(definition, answers);
    if (blockingIndex !== -1) goTo(blockingIndex, true);
    else if (questionnaireHistory.isPrevious("review")) questionnaireHistory.back();
    else goTo("review");
  };

  const next = () => {
    if (!validateCurrentStep()) return;
    if (currentStep && earlyEnd?.stepIndex === currentStep.stepIndex) {
      setPhase("ended-early");
      window.scrollTo({ top: 0, behavior: "auto" });
      return;
    }
    const nextStep = visibleSteps[position + 1];
    if (editing || !nextStep) goToReview();
    else goTo(nextStep.stepIndex);
  };

  const goBack = () => {
    if (previousStep) goBackTo(previousStep.stepIndex, editing && currentStep !== null);
  };

  const finish = (nextPhase: "submitted" | "already-submitted" | "closed") => {
    finished.current = true;
    draftDiscarded.current = true;
    draft.clear();
    setPhase(nextPhase);
    questionnaireHistory.unwind();
    window.scrollTo({ top: 0, behavior: "auto" });
  };

  const submitAnswers = async () => {
    const blockingIndex = getFirstInvalidStepIndex(definition, answers);
    if (blockingIndex !== -1) {
      goTo(blockingIndex, true);
      return;
    }

    setSubmitError(null);
    progressSync.cancel();
    try {
      await submit.mutateAsync({
        questionnaireId: questionnaire.id,
        answers: normalizeAnswersForSubmission(definition, answers),
      });
      finish("submitted");
    } catch (error) {
      if (isClosedError(error)) {
        finish("closed");
        return;
      }
      const code = getTrpcErrorCode(error);
      if (code === "CONFLICT") {
        finish("already-submitted");
        return;
      }
      setSubmitError(code === "TOO_MANY_REQUESTS" ? text.submitRateLimited : text.submitError);
    }
  };

  if (questionnaire.isClosed || phase === "closed") {
    return (
      <PublicSystemScreen
        code={text.closedCode}
        title={definition.copy.closedTitle}
        description={definition.copy.closedMessage}
        actions={
          <PublicLink
            href="/"
            className="font-heading text-xs font-bold tracking-[0.08em] text-accent uppercase hover:text-foreground"
          >
            {text.closedCta}
          </PublicLink>
        }
      />
    );
  }

  if (phase === "submitted" || phase === "already-submitted" || hasResponded) {
    const justSubmitted = phase === "submitted";
    return (
      <QuestionnaireThankYou
        title={justSubmitted ? definition.copy.successTitle : definition.copy.alreadySubmittedTitle}
        message={
          justSubmitted ? definition.copy.successMessage : definition.copy.alreadySubmittedMessage
        }
        actionHref={completionHref}
        actionLabel={completionLabel}
      />
    );
  }

  if (phase === "ended-early" && earlyEnd) {
    return (
      <QuestionnaireThankYou
        title={earlyEnd.title}
        message={earlyEnd.message}
        actionHref={completionHref}
        actionLabel={completionLabel}
        back={{ label: definition.copy.backLabel, onClick: () => setPhase("form") }}
      />
    );
  }

  if (phase === "intro") {
    return (
      <QuestionnaireIntro
        questionnaire={questionnaire}
        isLoading={!draft.isHydrated}
        hasDraft={started ? Object.keys(answers).length > 0 : draft.restoredDraft !== null}
        onStart={start}
      />
    );
  }

  const primaryLabel = submit.isPending
    ? text.submitting
    : !currentStep
      ? definition.copy.submitLabel
      : editing
        ? text.review.backToReview
        : definition.copy.nextLabel;

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex flex-1 flex-col bg-background focus:outline-none"
    >
      <QuestionnaireProgressHeader
        label={definition.copy.progressLabel}
        position={
          currentStep
            ? text.progressLabel(currentStep.stepIndex + 1, definition.steps.length)
            : text.review.title
        }
        completedSections={currentStep ? currentStep.stepIndex : definition.steps.length}
        totalSections={definition.steps.length}
      />
      <form
        noValidate
        className="flex flex-1 flex-col"
        onKeyDown={focusNextControlOnEnter}
        onSubmit={(event) => {
          event.preventDefault();
          if (currentStep) next();
          else void submitAnswers();
        }}
      >
        <div className={cn(questionnaireColumnClass, "flex-1 pt-8 sm:pt-12")}>
          {currentStep ? (
            <QuestionnaireStepForm
              step={currentStep.step}
              fields={currentStep.fields}
              answers={answers}
              errors={fieldErrors}
              errorSummary={errorSummary}
              onAnswerChange={updateAnswer}
            />
          ) : (
            <QuestionnaireReview
              sections={getQuestionnaireReviewSections(definition, answers)}
              disabled={submit.isPending}
              onEditStep={(stepIndex) => goTo(stepIndex, true)}
            />
          )}
          {submitError ? (
            <p
              role="alert"
              className="mt-6 border-l-[3px] border-accent bg-(--ui-error-bg) px-4 py-3 font-heading text-[15px] leading-snug font-semibold text-accent"
            >
              {submitError}
            </p>
          ) : null}
        </div>
        <QuestionnaireFlowActions
          backLabel={definition.copy.backLabel}
          backDisabled={!previousStep || submit.isPending}
          primaryLabel={primaryLabel}
          primaryDisabled={submit.isPending}
          primaryDescribedBy={`${pageId}-submit-status`}
          onBack={goBack}
        />
        <p id={`${pageId}-submit-status`} className="sr-only" aria-live="polite">
          {submit.isPending ? text.submittingStatus : ""}
        </p>
      </form>
    </main>
  );
}
