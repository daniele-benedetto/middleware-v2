import {
  getQuestionnaireOtherLabel,
  isQuestionnaireOtherAnswer,
} from "@/lib/server/modules/questionnaires/schema/definition";

import type { RouterOutputs } from "@/lib/trpc/types";

type QuestionnaireDefinition = RouterOutputs["questionnaires"]["getById"]["definition"];
export type QuestionnaireField = QuestionnaireDefinition["steps"][number]["fields"][number];

export type ResponseAnswerLabels = {
  answerMissing: string;
  answerYes: string;
  answerNo: string;
  invalidValue: string;
};

const KEY_COLUMN_FIELD_TYPES: ReadonlySet<QuestionnaireField["type"]> = new Set([
  "integer",
  "decimal",
  "scale",
  "boolean",
  "date",
  "datetime",
  "singleChoice",
  "multipleChoice",
]);

export const RESPONSE_KEY_COLUMN_LIMIT = 3;

export function formatResponseDateTime(value: string | null | undefined) {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "-"
    : date.toLocaleString("it-IT", {
        dateStyle: "short",
        timeStyle: "short",
        timeZone: "Europe/Rome",
      });
}

type ChoiceField = Extract<QuestionnaireField, { type: "singleChoice" | "multipleChoice" }>;

function formatChoiceValue(value: unknown, field: ChoiceField, labels: ResponseAnswerLabels) {
  if (isQuestionnaireOtherAnswer(value)) {
    return `${getQuestionnaireOtherLabel(field)}: ${value.other}`;
  }
  return field.options.find((option) => option.id === value)?.label ?? labels.invalidValue;
}

type GridField = Extract<QuestionnaireField, { type: "grid" }>;

function formatGridValue(value: unknown, field: GridField, labels: ResponseAnswerLabels) {
  if (typeof value !== "object" || Array.isArray(value)) return labels.invalidValue;
  const answer = value as Record<string, unknown>;
  const columns = new Map(field.columns.map((column) => [column.id, column.label]));
  return field.rows
    .map((row) => {
      const columnId = answer[row.id];
      const column =
        columnId === undefined
          ? labels.answerMissing
          : (columns.get(String(columnId)) ?? labels.invalidValue);
      return `${row.label}: ${column}`;
    })
    .join("\n");
}

export function formatResponseAnswer(
  value: unknown,
  field: QuestionnaireField,
  labels: ResponseAnswerLabels,
) {
  if (value === undefined || value === null || value === "") return labels.answerMissing;
  if (field.type === "boolean" || field.type === "consent")
    return value === true ? labels.answerYes : labels.answerNo;
  if (
    field.type === "singleChoice" &&
    (typeof value === "string" || isQuestionnaireOtherAnswer(value))
  )
    return formatChoiceValue(value, field, labels);
  if (field.type === "multipleChoice" && Array.isArray(value))
    return value.map((entry) => formatChoiceValue(entry, field, labels)).join(", ");
  if (field.type === "grid") return formatGridValue(value, field, labels);
  if ((field.type === "integer" || field.type === "decimal") && typeof value === "string") {
    return (
      field.alternatives?.find((alternative) => alternative.id === value)?.label ??
      labels.invalidValue
    );
  }
  if (typeof value === "string" || typeof value === "number") return String(value);
  return labels.invalidValue;
}

export function selectResponseKeyFields(
  definition: QuestionnaireDefinition,
  limit = RESPONSE_KEY_COLUMN_LIMIT,
): QuestionnaireField[] {
  return definition.steps
    .flatMap((step) => step.fields)
    .filter((field) => KEY_COLUMN_FIELD_TYPES.has(field.type))
    .slice(0, limit);
}
