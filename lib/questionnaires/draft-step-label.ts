import { i18n } from "@/lib/i18n";

type StepsDefinition = { steps: ReadonlyArray<{ title?: string }> };

export function formatDraftStepLabel(definition: StepsDefinition, stepIndex: number): string {
  const text = i18n.cms.lists.questionnaires.responses.drafts;
  if (stepIndex >= definition.steps.length) return text.reviewStep;
  return text.stepLabel(stepIndex + 1, definition.steps[stepIndex]?.title ?? "");
}
