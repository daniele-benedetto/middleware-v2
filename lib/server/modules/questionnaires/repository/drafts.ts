import "server-only";

import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { buildQuestionnaireDraftsWhere } from "@/lib/server/modules/questionnaires/repository/drafts-where";

import type { PaginationParams } from "@/lib/server/http/pagination";
import type { QuestionnaireDraftsFilter } from "@/lib/server/modules/questionnaires/schema/drafts";

export type QuestionnaireDraftProgressWrite = {
  questionnaireId: string;
  anonymousTokenHash: string;
  answers: Record<string, unknown>;
  answeredCount: number;
  totalCount: number;
  stepIndex: number;
  restart: boolean;
};

export type QuestionnaireDraftRecord = {
  id: string;
  questionnaireId: string;
  answers: unknown;
  answeredCount: number;
  totalCount: number;
  currentStepIndex: number;
  furthestStepIndex: number;
  startedAt: Date;
  lastSeenAt: Date;
};

export type QuestionnaireDraftStepCount = { furthestStepIndex: number; count: number };

export type QuestionnaireDraftsScope = {
  questionnaireId: string;
  filter: QuestionnaireDraftsFilter;
  now: Date;
};

const QUESTIONNAIRE_DRAFT_SELECT = {
  id: true,
  questionnaireId: true,
  answers: true,
  answeredCount: true,
  totalCount: true,
  currentStepIndex: true,
  furthestStepIndex: true,
  startedAt: true,
  lastSeenAt: true,
} as const satisfies Prisma.QuestionnaireDraftSelect;

const QUESTIONNAIRE_DRAFT_ORDER: Prisma.QuestionnaireDraftOrderByWithRelationInput[] = [
  { lastSeenAt: "desc" },
  { id: "desc" },
];

function toWhere(scope: QuestionnaireDraftsScope) {
  return buildQuestionnaireDraftsWhere(scope.questionnaireId, scope.filter, scope.now);
}

export const questionnaireDraftsRepository = {
  async upsertProgress(input: QuestionnaireDraftProgressWrite): Promise<boolean> {
    const answers = JSON.stringify(input.answers);
    const affected = await prisma.$executeRaw`
      INSERT INTO "questionnaire_drafts" (
        "id", "questionnaireId", "anonymousTokenHash", "answers", "answeredCount", "totalCount",
        "currentStepIndex", "furthestStepIndex", "startedAt", "lastSeenAt"
      )
      SELECT
        gen_random_uuid()::text, ${input.questionnaireId}, ${input.anonymousTokenHash},
        ${answers}::jsonb, ${input.answeredCount}, ${input.totalCount},
        ${input.stepIndex}, ${input.stepIndex}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      WHERE NOT EXISTS (
        SELECT 1 FROM "questionnaire_responses"
        WHERE "questionnaireId" = ${input.questionnaireId}
          AND "anonymousTokenHash" = ${input.anonymousTokenHash}
      )
      ON CONFLICT ("questionnaireId", "anonymousTokenHash") DO UPDATE SET
        "answers" = EXCLUDED."answers",
        "answeredCount" = EXCLUDED."answeredCount",
        "totalCount" = EXCLUDED."totalCount",
        "currentStepIndex" = EXCLUDED."currentStepIndex",
        "furthestStepIndex" = CASE
          WHEN ${input.restart} THEN EXCLUDED."furthestStepIndex"
          ELSE GREATEST("questionnaire_drafts"."furthestStepIndex", EXCLUDED."furthestStepIndex")
        END,
        "startedAt" = CASE
          WHEN ${input.restart} THEN EXCLUDED."startedAt"
          ELSE "questionnaire_drafts"."startedAt"
        END,
        "lastSeenAt" = EXCLUDED."lastSeenAt"
    `;
    return affected > 0;
  },
  async list(scope: QuestionnaireDraftsScope, pagination: PaginationParams) {
    return prisma.questionnaireDraft.findMany({
      where: toWhere(scope),
      orderBy: QUESTIONNAIRE_DRAFT_ORDER,
      skip: (pagination.page - 1) * pagination.pageSize,
      take: pagination.pageSize,
      select: QUESTIONNAIRE_DRAFT_SELECT,
    });
  },
  async listAll(scope: QuestionnaireDraftsScope) {
    return prisma.questionnaireDraft.findMany({
      where: toWhere(scope),
      orderBy: QUESTIONNAIRE_DRAFT_ORDER,
      select: QUESTIONNAIRE_DRAFT_SELECT,
    });
  },
  async count(scope: QuestionnaireDraftsScope) {
    return prisma.questionnaireDraft.count({ where: toWhere(scope) });
  },
  async countByFurthestStep(
    scope: QuestionnaireDraftsScope,
  ): Promise<QuestionnaireDraftStepCount[]> {
    const groups = await prisma.questionnaireDraft.groupBy({
      by: ["furthestStepIndex"],
      where: toWhere(scope),
      _count: { _all: true },
    });
    return groups.map((group) => ({
      furthestStepIndex: group.furthestStepIndex,
      count: group._count._all,
    }));
  },
  async getById(id: string, questionnaireId: string) {
    return prisma.questionnaireDraft.findFirst({
      where: { id, questionnaireId },
      select: QUESTIONNAIRE_DRAFT_SELECT,
    });
  },
  async delete(id: string, questionnaireId: string) {
    const result = await prisma.questionnaireDraft.deleteMany({ where: { id, questionnaireId } });
    return result.count;
  },
  async deleteMany(scope: QuestionnaireDraftsScope) {
    const result = await prisma.questionnaireDraft.deleteMany({ where: toWhere(scope) });
    return result.count;
  },
};
