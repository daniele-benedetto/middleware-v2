import { i18n } from "@/lib/i18n";
import { formatDraftStepLabel } from "@/lib/questionnaires/draft-step-label";
import {
  formatQuestionnaireCsvAnswerCells,
  getQuestionnaireCsvColumns,
  serializeQuestionnaireCsv,
} from "@/lib/server/modules/questionnaires/csv-format";

import type { QuestionnaireDefinition } from "@/lib/server/modules/questionnaires/schema/definition";

export type QuestionnaireDraftCsvRow = {
  id: string;
  answers: Record<string, unknown>;
  answeredCount: number;
  totalCount: number;
  furthestStepIndex: number;
  startedAt: Date;
  lastSeenAt: Date;
};

export function createQuestionnaireDraftsCsv(
  definition: QuestionnaireDefinition,
  drafts: QuestionnaireDraftCsvRow[],
) {
  const text = i18n.cms.forms.resources.questionnaires.csv;
  const columns = getQuestionnaireCsvColumns([definition]);
  const header = [
    text.draftId,
    text.startedAt,
    text.lastSeenAt,
    text.furthestStep,
    text.answeredCount,
    text.totalCount,
    ...columns.map((column) => column.label),
  ];
  const rows = drafts.map((draft) => [
    draft.id,
    draft.startedAt.toISOString(),
    draft.lastSeenAt.toISOString(),
    formatDraftStepLabel(definition, draft.furthestStepIndex),
    draft.answeredCount,
    draft.totalCount,
    ...formatQuestionnaireCsvAnswerCells(definition, draft.answers, columns),
  ]);

  return serializeQuestionnaireCsv([header, ...rows]);
}
