import {
  getQuestionnaireOtherMaxLength,
  isQuestionnaireOtherAnswer,
  resolveQuestionnaireLogic,
} from "@/lib/server/modules/questionnaires/schema/definition";

import type {
  QuestionnaireOtherAnswer,
  QuestionnaireChoiceField,
  QuestionnaireDefinition,
  QuestionnaireField,
  QuestionnaireGridField,
} from "@/lib/server/modules/questionnaires/schema/definition";

type PartialAnswers = Record<string, unknown>;
type Dropped = typeof dropped;

const dropped = Symbol("dropped");

export const QUESTIONNAIRE_PARTIAL_TEXT_MAX_LENGTH = 5000;
export const QUESTIONNAIRE_PARTIAL_SHORT_TEXT_MAX_LENGTH = 500;
export const QUESTIONNAIRE_PARTIAL_ANSWERS_MAX_BYTES = 32 * 1024;
export const QUESTIONNAIRE_PARTIAL_ANSWERS_MAX_KEYS = 500;

function truncate(value: string, maxLength: number) {
  return value.length > maxLength ? value.slice(0, maxLength) : value;
}

function sanitizeText(value: unknown, maxLength: number): string | Dropped {
  if (typeof value !== "string" || value.trim() === "") return dropped;
  return truncate(value, maxLength);
}

function sanitizeNumber(
  field: Extract<QuestionnaireField, { type: "integer" | "decimal" | "scale" }>,
  value: unknown,
): number | string | Dropped {
  if (typeof value === "number") return Number.isFinite(value) ? value : dropped;
  if (field.type === "scale" || typeof value !== "string") return dropped;
  return field.alternatives?.some((alternative) => alternative.id === value) ? value : dropped;
}

function sanitizeDate(value: unknown): string | Dropped {
  if (typeof value !== "string" || value.length > 40) return dropped;
  return Number.isFinite(Date.parse(value)) ? value : dropped;
}

function sanitizeChoiceEntry(field: QuestionnaireChoiceField, value: unknown) {
  if (typeof value === "string") {
    return field.options.some((option) => option.id === value) ? value : dropped;
  }
  if (!field.allowOther || !isQuestionnaireOtherAnswer(value) || value.other.trim() === "") {
    return dropped;
  }
  return { other: truncate(value.other, getQuestionnaireOtherMaxLength(field)) };
}

function sanitizeMultipleChoice(field: QuestionnaireChoiceField, value: unknown) {
  if (!Array.isArray(value)) return dropped;
  const seenOptionIds = new Set<string>();
  let hasOther = false;
  const entries = value.flatMap((entry): Array<string | QuestionnaireOtherAnswer> => {
    const sanitized = sanitizeChoiceEntry(field, entry);
    if (sanitized === dropped) return [];
    if (typeof sanitized === "string") {
      if (seenOptionIds.has(sanitized)) return [];
      seenOptionIds.add(sanitized);
      return [sanitized];
    }
    if (hasOther) return [];
    hasOther = true;
    return [sanitized];
  });
  return entries.length > 0 ? entries : dropped;
}

function sanitizeGrid(field: QuestionnaireGridField, value: unknown) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return dropped;
  const answer = value as Record<string, unknown>;
  const columnIds = new Set(field.columns.map((column) => column.id));
  const entries = field.rows.flatMap((row) => {
    const columnId = answer[row.id];
    return typeof columnId === "string" && columnIds.has(columnId)
      ? [[row.id, columnId] as const]
      : [];
  });
  return entries.length > 0 ? Object.fromEntries(entries) : dropped;
}

function sanitizeFieldAnswer(field: QuestionnaireField, value: unknown): unknown {
  switch (field.type) {
    case "text":
    case "textarea":
      return sanitizeText(value, field.maxLength ?? QUESTIONNAIRE_PARTIAL_TEXT_MAX_LENGTH);
    case "email":
    case "phone":
    case "url":
      return sanitizeText(value, QUESTIONNAIRE_PARTIAL_SHORT_TEXT_MAX_LENGTH);
    case "integer":
    case "decimal":
    case "scale":
      return sanitizeNumber(field, value);
    case "boolean":
    case "consent":
      return typeof value === "boolean" ? value : dropped;
    case "date":
    case "datetime":
      return sanitizeDate(value);
    case "singleChoice":
      return sanitizeChoiceEntry(field, value);
    case "multipleChoice":
      return sanitizeMultipleChoice(field, value);
    case "grid":
      return sanitizeGrid(field, value);
    case "information":
      return dropped;
  }
}

function sanitizeShapes(definition: QuestionnaireDefinition, input: PartialAnswers) {
  const output: PartialAnswers = {};
  for (const field of definition.steps.flatMap((step) => step.fields)) {
    if (!Object.hasOwn(input, field.id)) continue;
    const value = sanitizeFieldAnswer(field, input[field.id]);
    if (value !== dropped) output[field.id] = value;
  }
  return output;
}

function isEmptyChoiceAnswer(value: unknown) {
  return value === undefined || (Array.isArray(value) && value.length === 0);
}

export function sanitizeQuestionnairePartialAnswers(
  definition: QuestionnaireDefinition,
  input: PartialAnswers,
): PartialAnswers {
  const shaped = sanitizeShapes(definition, input);
  const logic = resolveQuestionnaireLogic(definition, shaped);
  const output: PartialAnswers = {};

  for (const [fieldId, value] of Object.entries(logic.answers)) {
    if (!logic.visibleFieldIds.has(fieldId) || isEmptyChoiceAnswer(value)) continue;
    output[fieldId] = value;
  }

  return output;
}

export function getQuestionnairePartialAnswersSize(answers: PartialAnswers) {
  return new TextEncoder().encode(JSON.stringify(answers)).byteLength;
}
