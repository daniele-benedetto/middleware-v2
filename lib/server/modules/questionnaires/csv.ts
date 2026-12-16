import { i18n } from "@/lib/i18n";
import {
  formatQuestionnaireCsvAnswerCells,
  getQuestionnaireCsvColumns,
  serializeQuestionnaireCsv,
} from "@/lib/server/modules/questionnaires/csv-format";
import { questionnaireDefinitionSchema } from "@/lib/server/modules/questionnaires/schema";

type CsvResponse = {
  id: string;
  schemaVersion: number;
  definitionSnapshot: unknown;
  answers: Record<string, unknown>;
  submittedAt: Date;
};

export function createQuestionnaireResponsesCsv(responses: CsvResponse[]) {
  const text = i18n.cms.forms.resources.questionnaires.csv;
  const parsed = responses.map((response) => ({
    response,
    definition: questionnaireDefinitionSchema.parse(response.definitionSnapshot),
  }));
  const columns = getQuestionnaireCsvColumns(parsed.map((entry) => entry.definition));
  const header = [
    text.responseId,
    text.submittedAt,
    text.schemaVersion,
    ...columns.map((column) => column.label),
  ];
  const rows = parsed.map(({ response, definition }) => [
    response.id,
    response.submittedAt.toISOString(),
    response.schemaVersion,
    ...formatQuestionnaireCsvAnswerCells(definition, response.answers, columns),
  ]);

  return serializeQuestionnaireCsv([header, ...rows]);
}
