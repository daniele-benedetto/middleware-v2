import { i18n } from "@/lib/i18n";
import { questionnaireDefinitionSchema } from "@/lib/server/modules/questionnaires/schema";
import {
  getQuestionnaireOtherLabel,
  isQuestionnaireOtherAnswer,
  resolveQuestionnaireLogic,
} from "@/lib/server/modules/questionnaires/schema/definition";
import {
  getQuestionnaireGridRowAnswer,
  getQuestionnaireGridRowLabel,
} from "@/lib/server/modules/questionnaires/schema/grid";

type CsvResponse = {
  id: string;
  schemaVersion: number;
  definitionSnapshot: unknown;
  answers: Record<string, unknown>;
  submittedAt: Date;
};

type CsvColumn = {
  id: string;
  fieldId: string;
  gridRowId?: string;
  label: string;
  options?: Map<string, string>;
  otherLabel?: string;
};

function escapeSpreadsheetFormula(value: string) {
  return /^[=+\-@]/.test(value) ? `'${value}` : value;
}

function escapeCsv(value: unknown) {
  const text = escapeSpreadsheetFormula(String(value ?? ""));
  return `"${text.replaceAll('"', '""')}"`;
}

function formatAnswerValue(value: unknown, column: CsvColumn) {
  if (isQuestionnaireOtherAnswer(value)) return `${column.otherLabel}: ${value.other}`;
  return column.options?.get(String(value)) ?? String(value ?? "");
}

function formatAnswer(value: unknown, column: CsvColumn) {
  if (Array.isArray(value)) {
    return value.map((item) => formatAnswerValue(item, column)).join(" | ");
  }
  return formatAnswerValue(value, column);
}

function getColumnAnswer(answers: Record<string, unknown>, column: CsvColumn) {
  const value = answers[column.fieldId];
  return column.gridRowId ? getQuestionnaireGridRowAnswer(value, column.gridRowId) : value;
}

function getColumns(responses: CsvResponse[]) {
  const columns = new Map<string, CsvColumn>();

  for (const response of responses) {
    const definition = questionnaireDefinitionSchema.parse(response.definitionSnapshot);
    for (const step of definition.steps) {
      for (const field of step.fields) {
        if (field.type === "information" || columns.has(field.id)) continue;
        const stepLabel = step.title ?? i18n.cms.forms.resources.questionnaires.stepFallback(1);
        if (field.type === "grid") {
          const options = new Map(field.columns.map((column) => [column.id, column.label]));
          for (const row of field.rows) {
            if (columns.has(row.id)) continue;
            columns.set(row.id, {
              id: row.id,
              fieldId: field.id,
              gridRowId: row.id,
              label: `${stepLabel} · ${getQuestionnaireGridRowLabel(field, row.label)}`,
              options,
            });
          }
          continue;
        }
        const isChoice = field.type === "singleChoice" || field.type === "multipleChoice";
        const labelledItems = isChoice
          ? field.options
          : field.type === "integer" || field.type === "decimal"
            ? field.alternatives
            : undefined;
        const options = labelledItems
          ? new Map(labelledItems.map((item) => [item.id, item.label]))
          : undefined;
        columns.set(field.id, {
          id: field.id,
          fieldId: field.id,
          label: `${stepLabel} · ${field.label}`,
          options,
          otherLabel: isChoice ? getQuestionnaireOtherLabel(field) : undefined,
        });
      }
    }
  }

  return [...columns.values()];
}

export function createQuestionnaireResponsesCsv(responses: CsvResponse[]) {
  const columns = getColumns(responses);
  const header = [
    i18n.cms.forms.resources.questionnaires.csv.responseId,
    i18n.cms.forms.resources.questionnaires.csv.submittedAt,
    i18n.cms.forms.resources.questionnaires.csv.schemaVersion,
    ...columns.map((column) => column.label),
  ];
  const notShown = i18n.cms.forms.resources.questionnaires.csv.notShown;
  const rows = responses.map((response) => {
    const definition = questionnaireDefinitionSchema.parse(response.definitionSnapshot);
    const { visibleFieldIds } = resolveQuestionnaireLogic(definition, response.answers);
    return [
      response.id,
      response.submittedAt.toISOString(),
      response.schemaVersion,
      ...columns.map((column) =>
        visibleFieldIds.has(column.fieldId)
          ? formatAnswer(getColumnAnswer(response.answers, column), column)
          : notShown,
      ),
    ];
  });

  return [header, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\r\n");
}
