import { i18n } from "@/lib/i18n";
import { formatDraftStepLabel } from "@/lib/questionnaires/draft-step-label";

import type {
  QuestionnaireDraftActivityFilter,
  QuestionnaireDraftsFilter,
} from "@/lib/server/modules/questionnaires/schema/drafts";

type StepsDefinition = { steps: ReadonlyArray<{ title?: string }> };

const text = i18n.cms.lists.questionnaires.responses.drafts.filters;

export const DRAFT_ACTIVITY_OPTIONS = [
  "all",
  "active24h",
  "idle1d",
  "idle7d",
  "idle30d",
] as const satisfies readonly QuestionnaireDraftActivityFilter[];

export const DEFAULT_DRAFTS_FILTER: QuestionnaireDraftsFilter = {
  activity: "all",
  minStepIndex: 0,
  answeredOnly: false,
};

export function parseDraftActivity(value: string): QuestionnaireDraftActivityFilter {
  return DRAFT_ACTIVITY_OPTIONS.find((option) => option === value) ?? "all";
}

export function isDraftsFilterActive(filter: QuestionnaireDraftsFilter) {
  return filter.activity !== "all" || filter.minStepIndex > 0 || filter.answeredOnly;
}

export function getDraftMinStepOptions(definition: StepsDefinition) {
  return [
    { value: "0", label: text.minStepAny },
    ...Array.from({ length: definition.steps.length }, (_, index) => ({
      value: String(index + 1),
      label: formatDraftStepLabel(definition, index + 1),
    })),
  ];
}

export function describeDraftsFilter(
  filter: QuestionnaireDraftsFilter,
  definition: StepsDefinition,
): string {
  return [
    filter.activity !== "all" ? text.summaryActivity(text.activityOptions[filter.activity]) : null,
    filter.minStepIndex > 0
      ? text.summaryMinStep(formatDraftStepLabel(definition, filter.minStepIndex))
      : null,
    filter.answeredOnly ? text.summaryAnswered : null,
  ]
    .filter((part): part is string => part !== null)
    .join(", ");
}
