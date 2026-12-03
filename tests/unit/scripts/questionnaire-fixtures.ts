import {
  createQuestionnaireAnswersSchema,
  resolveQuestionnaireLogic,
} from "@/lib/server/modules/questionnaires/schema/definition";

import type {
  QuestionnaireDefinition,
  QuestionnaireField,
} from "@/lib/server/modules/questionnaires/schema/definition";

export type Answers = Record<string, unknown>;

function sampleAnswer(field: QuestionnaireField, hiddenOptionIds: ReadonlySet<string>) {
  switch (field.type) {
    case "singleChoice":
    case "multipleChoice": {
      const option = field.options.find((candidate) => !hiddenOptionIds.has(candidate.id));
      const value = option ? option.id : { other: "Altro" };
      return field.type === "singleChoice" ? value : [value];
    }
    case "grid":
      return Object.fromEntries(field.rows.map((row) => [row.id, field.columns[0].id]));
    case "integer":
    case "decimal":
    case "scale":
      return field.min ?? 0;
    case "email":
      return "persona@example.org";
    case "phone":
      return "3330000000";
    case "boolean":
    case "consent":
      return true;
    default:
      return "Risposta";
  }
}

export function fillRequired(target: QuestionnaireDefinition, preset: Answers): Answers {
  const answers = { ...preset };
  const targetFields = target.steps.flatMap((step) => step.fields);
  for (let round = 0; round < 20; round += 1) {
    const logic = resolveQuestionnaireLogic(target, answers);
    const missing = targetFields.filter(
      (field) => logic.requiredFieldIds.has(field.id) && answers[field.id] === undefined,
    );
    if (missing.length === 0) return answers;
    for (const field of missing) answers[field.id] = sampleAnswer(field, logic.hiddenOptionIds);
  }
  throw new Error("Required answers did not converge");
}

export function expectValidSubmission(target: QuestionnaireDefinition, preset: Answers) {
  const answers = fillRequired(target, preset);
  const result = createQuestionnaireAnswersSchema(target).safeParse(answers);
  expect(result.error?.issues ?? []).toEqual([]);
  return resolveQuestionnaireLogic(target, answers);
}
