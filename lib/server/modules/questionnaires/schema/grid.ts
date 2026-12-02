import type {
  QuestionnaireChoiceField,
  QuestionnaireGridField,
} from "@/lib/server/modules/questionnaires/schema/definition";

export function getQuestionnaireGridRowLabel(field: QuestionnaireGridField, rowLabel: string) {
  return `${field.label} — ${rowLabel}`;
}

export function toQuestionnaireGridRowFields(
  field: QuestionnaireGridField,
): QuestionnaireChoiceField[] {
  return field.rows.map((row) => ({
    id: row.id,
    type: "singleChoice",
    label: getQuestionnaireGridRowLabel(field, row.label),
    description: field.description,
    required: field.required,
    publicResults: field.publicResults,
    resultsOrder: "definition",
    options: field.columns.map((column) => ({ id: column.id, label: column.label })),
  }));
}

export function getQuestionnaireGridRowAnswer(answer: unknown, rowId: string): unknown {
  if (typeof answer !== "object" || answer === null || Array.isArray(answer)) return undefined;
  return (answer as Record<string, unknown>)[rowId];
}
