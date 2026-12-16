import type { Prisma } from "@/lib/generated/prisma/client";
import type {
  QuestionnaireDraftActivityFilter,
  QuestionnaireDraftsFilter,
} from "@/lib/server/modules/questionnaires/schema/drafts";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const IDLE_DAYS: Partial<Record<QuestionnaireDraftActivityFilter, number>> = {
  idle1d: 1,
  idle7d: 7,
  idle30d: 30,
};

function buildLastSeenWhere(
  activity: QuestionnaireDraftActivityFilter,
  now: Date,
): Prisma.DateTimeFilter<"QuestionnaireDraft"> | undefined {
  if (activity === "active24h") return { gte: new Date(now.getTime() - DAY_MS) };
  const idleDays = IDLE_DAYS[activity];
  return idleDays ? { lt: new Date(now.getTime() - idleDays * DAY_MS) } : undefined;
}

export function isQuestionnaireDraftsFilterActive(filter: QuestionnaireDraftsFilter) {
  return filter.activity !== "all" || filter.minStepIndex > 0 || filter.answeredOnly;
}

export function buildQuestionnaireDraftsWhere(
  questionnaireId: string,
  filter: QuestionnaireDraftsFilter,
  now: Date,
): Prisma.QuestionnaireDraftWhereInput {
  const lastSeenAt = buildLastSeenWhere(filter.activity, now);
  return {
    questionnaireId,
    ...(lastSeenAt ? { lastSeenAt } : {}),
    ...(filter.minStepIndex > 0 ? { furthestStepIndex: { gte: filter.minStepIndex } } : {}),
    ...(filter.answeredOnly ? { answeredCount: { gt: 0 } } : {}),
  };
}
