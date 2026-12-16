import "server-only";

import { z } from "zod";

import { ApiError } from "@/lib/server/http/api-error";
import { createQuestionnaireDraftsCsv } from "@/lib/server/modules/questionnaires/csv-drafts";
import { cmsQuestionnairesRepository } from "@/lib/server/modules/questionnaires/repository";
import { questionnaireDraftsRepository } from "@/lib/server/modules/questionnaires/repository/drafts";
import { isQuestionnaireDraftsFilterActive } from "@/lib/server/modules/questionnaires/repository/drafts-where";
import { questionnaireDefinitionSchema } from "@/lib/server/modules/questionnaires/schema";
import { normalizeSlug } from "@/lib/server/validation/slug";

import type { PaginationParams } from "@/lib/server/http/pagination";
import type {
  QuestionnaireDraftRecord,
  QuestionnaireDraftStepCount,
  QuestionnaireDraftsScope,
} from "@/lib/server/modules/questionnaires/repository/drafts";
import type { QuestionnaireDefinition } from "@/lib/server/modules/questionnaires/schema";
import type { QuestionnaireDraftsFilter } from "@/lib/server/modules/questionnaires/schema/drafts";

type CmsQuestionnaireDraftsRepositories = {
  getQuestionnaire: (id: string) => Promise<{
    id: string;
    slug: string;
    definition: unknown;
    _count: { responses: number };
  } | null>;
  list: (
    scope: QuestionnaireDraftsScope,
    pagination: PaginationParams,
  ) => Promise<QuestionnaireDraftRecord[]>;
  listAll: (scope: QuestionnaireDraftsScope) => Promise<QuestionnaireDraftRecord[]>;
  count: (scope: QuestionnaireDraftsScope) => Promise<number>;
  countByFurthestStep: (scope: QuestionnaireDraftsScope) => Promise<QuestionnaireDraftStepCount[]>;
  getById: (id: string, questionnaireId: string) => Promise<QuestionnaireDraftRecord | null>;
  delete: (id: string, questionnaireId: string) => Promise<number>;
  deleteMany: (scope: QuestionnaireDraftsScope) => Promise<number>;
};

const UNFILTERED: QuestionnaireDraftsFilter = {
  activity: "all",
  minStepIndex: 0,
  answeredOnly: false,
};

const answersRecordSchema = z.record(z.string(), z.unknown());

function toListItem(record: QuestionnaireDraftRecord) {
  return {
    id: record.id,
    answeredCount: record.answeredCount,
    totalCount: record.totalCount,
    currentStepIndex: record.currentStepIndex,
    furthestStepIndex: record.furthestStepIndex,
    startedAt: record.startedAt.toISOString(),
    lastSeenAt: record.lastSeenAt.toISOString(),
  };
}

function toAnswers(value: unknown): Record<string, unknown> {
  const result = answersRecordSchema.safeParse(value);
  return result.success ? result.data : {};
}

export function summarizeQuestionnaireDraftSteps(
  definition: QuestionnaireDefinition,
  counts: QuestionnaireDraftStepCount[],
) {
  const lastIndex = definition.steps.length;
  const stoppedAt = new Map<number, number>();
  for (const { furthestStepIndex, count } of counts) {
    const index = Math.min(Math.max(0, furthestStepIndex), lastIndex);
    stoppedAt.set(index, (stoppedAt.get(index) ?? 0) + count);
  }
  const total = [...stoppedAt.values()].reduce((sum, count) => sum + count, 0);
  let reachedCount = total;

  return Array.from({ length: lastIndex + 1 }, (_, stepIndex) => {
    const stoppedCount = stoppedAt.get(stepIndex) ?? 0;
    const entry = {
      stepIndex,
      title: definition.steps[stepIndex]?.title ?? "",
      isReview: stepIndex === lastIndex,
      stoppedCount,
      reachedCount,
    };
    reachedCount -= stoppedCount;
    return entry;
  });
}

function sumCounts(counts: QuestionnaireDraftStepCount[]) {
  return counts.reduce((sum, entry) => sum + entry.count, 0);
}

function toCsvRow(record: QuestionnaireDraftRecord) {
  return {
    id: record.id,
    answers: toAnswers(record.answers),
    answeredCount: record.answeredCount,
    totalCount: record.totalCount,
    furthestStepIndex: record.furthestStepIndex,
    startedAt: record.startedAt,
    lastSeenAt: record.lastSeenAt,
  };
}

export function createCmsQuestionnaireDraftsService(
  repositories: CmsQuestionnaireDraftsRepositories = {
    getQuestionnaire: cmsQuestionnairesRepository.getById,
    list: questionnaireDraftsRepository.list,
    listAll: questionnaireDraftsRepository.listAll,
    count: questionnaireDraftsRepository.count,
    countByFurthestStep: questionnaireDraftsRepository.countByFurthestStep,
    getById: questionnaireDraftsRepository.getById,
    delete: questionnaireDraftsRepository.delete,
    deleteMany: questionnaireDraftsRepository.deleteMany,
  },
  now: () => Date = () => new Date(),
) {
  async function requireQuestionnaire(id: string) {
    const questionnaire = await repositories.getQuestionnaire(id);
    if (!questionnaire) throw new ApiError(404, "NOT_FOUND", "Questionnaire not found");
    return {
      ...questionnaire,
      definition: questionnaireDefinitionSchema.parse(questionnaire.definition),
    };
  }

  function scope(questionnaireId: string, filter: QuestionnaireDraftsFilter) {
    return { questionnaireId, filter, now: now() };
  }

  return {
    async getOverview(questionnaireId: string, filter: QuestionnaireDraftsFilter) {
      const questionnaire = await requireQuestionnaire(questionnaireId);
      const filtered = isQuestionnaireDraftsFilterActive(filter);
      const [counts, totalDraftCount] = await Promise.all([
        repositories.countByFurthestStep(scope(questionnaireId, filter)),
        filtered ? repositories.count(scope(questionnaireId, UNFILTERED)) : null,
      ]);
      const draftCount = sumCounts(counts);
      return {
        filtered,
        draftCount,
        totalDraftCount: totalDraftCount ?? draftCount,
        responseCount: questionnaire._count.responses,
        steps: summarizeQuestionnaireDraftSteps(questionnaire.definition, counts),
      };
    },
    async list(
      questionnaireId: string,
      filter: QuestionnaireDraftsFilter,
      pagination: PaginationParams,
    ) {
      const draftsScope = scope(questionnaireId, filter);
      const [items, total] = await Promise.all([
        repositories.list(draftsScope, pagination),
        repositories.count(draftsScope),
      ]);
      return { items: items.map(toListItem), total };
    },
    async getById(id: string, questionnaireId: string) {
      const [questionnaire, record] = await Promise.all([
        requireQuestionnaire(questionnaireId),
        repositories.getById(id, questionnaireId),
      ]);
      if (!record) throw new ApiError(404, "NOT_FOUND", "Questionnaire draft not found");
      return {
        ...toListItem(record),
        questionnaireId: record.questionnaireId,
        definition: questionnaire.definition,
        answers: toAnswers(record.answers),
      };
    },
    async delete(id: string, questionnaireId: string) {
      const deletedCount = await repositories.delete(id, questionnaireId);
      if (deletedCount === 0) throw new ApiError(404, "NOT_FOUND", "Questionnaire draft not found");
      return { deletedCount };
    },
    async deleteMany(questionnaireId: string, filter: QuestionnaireDraftsFilter) {
      await requireQuestionnaire(questionnaireId);
      return { deletedCount: await repositories.deleteMany(scope(questionnaireId, filter)) };
    },
    async exportCsv(questionnaireId: string, filter: QuestionnaireDraftsFilter) {
      const questionnaire = await requireQuestionnaire(questionnaireId);
      const records = await repositories.listAll(scope(questionnaireId, filter));
      return {
        filename: `questionnaire-${normalizeSlug(questionnaire.slug) || questionnaire.id}-in-progress.csv`,
        content: createQuestionnaireDraftsCsv(questionnaire.definition, records.map(toCsvRow)),
      };
    },
  };
}

export const cmsQuestionnaireDraftsService = createCmsQuestionnaireDraftsService();
