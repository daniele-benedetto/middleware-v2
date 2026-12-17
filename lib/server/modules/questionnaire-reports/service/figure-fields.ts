import "server-only";

import { createQuestionnaireFieldAnswerSchema } from "@/lib/server/modules/questionnaires/schema";
import { QUESTIONNAIRE_OTHER_OPTION_ID } from "@/lib/server/modules/questionnaires/schema/definition";

import type {
  QuestionnaireDefinition,
  QuestionnaireField,
} from "@/lib/server/modules/questionnaires/schema";
import type { AnalysisResponseRecord } from "@/lib/server/modules/questionnaires/service/analysis";

export type FigureRecord = AnalysisResponseRecord;

export type NumericFigureField = Extract<
  QuestionnaireField,
  { type: "scale" | "integer" | "decimal" }
>;

const numberFormatter = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 1 });

export function formatFigureNumber(value: number) {
  return numberFormatter.format(value);
}

export function indexQuestionnaireFields(definition: QuestionnaireDefinition) {
  return new Map<string, QuestionnaireField>(
    definition.steps.flatMap((step) => step.fields).map((field) => [field.id, field]),
  );
}

export function isNumericFigureField(field: QuestionnaireField): field is NumericFigureField {
  return field.type === "scale" || field.type === "integer" || field.type === "decimal";
}

function readAnswers(record: FigureRecord): Record<string, unknown> {
  const answers = record.answers;
  return answers && typeof answers === "object" && !Array.isArray(answers)
    ? (answers as Record<string, unknown>)
    : {};
}

export function parseFigureAnswer(field: QuestionnaireField, record: FigureRecord): unknown {
  const schema = createQuestionnaireFieldAnswerSchema(field);
  const value = readAnswers(record)[field.id];
  if (!schema || value === undefined) return undefined;
  const result = schema.safeParse(value);
  return result.success ? result.data : undefined;
}

export function readNumericFigureAnswer(field: NumericFigureField, record: FigureRecord) {
  const value = parseFigureAnswer(field, record);
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function toChoiceOptionId(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (typeof value === "boolean") return value ? "true" : "false";
  if (value && typeof value === "object" && "other" in value) return QUESTIONNAIRE_OTHER_OPTION_ID;
  return null;
}
