import "server-only";

import {
  describeQuestionnaireRule,
  getQuestionnaireOtherLabel,
} from "@/lib/server/modules/questionnaires/schema/definition";

import type { QuestionnaireDefinition } from "@/lib/server/modules/questionnaires/schema";
import type {
  QuestionnaireDescribedCondition,
  QuestionnaireDescribedRule,
} from "@/lib/server/modules/questionnaires/schema/logic";

const POSITIVE_OPERATORS = new Set(["equals", "isOneOf", "includes", "includesAny", "includesAll"]);
const NEGATIVE_OPERATORS = new Set(["notEquals", "isNoneOf", "notIncludes"]);

function quoteValues(values: Array<string | number>, joiner: string) {
  return values.map((value) => `«${value}»`).join(joiner);
}

function describeCondition(condition: QuestionnaireDescribedCondition) {
  const question = `“${condition.fieldLabel}”`;
  if (condition.operator === "answered") return `ha risposto a ${question}`;
  if (condition.operator === "notAnswered") return `non ha risposto a ${question}`;
  if (condition.valueKind === "text" && POSITIVE_OPERATORS.has(condition.operator)) {
    const joiner = condition.operator === "includesAll" ? " e " : " o ";
    return `ha risposto ${quoteValues(condition.values, joiner)} a ${question}`;
  }
  if (condition.valueKind === "text" && NEGATIVE_OPERATORS.has(condition.operator)) {
    return `non ha risposto ${quoteValues(condition.values, " né ")} a ${question}`;
  }
  return `rientra in una condizione su ${question}`;
}

function describeRule(rule: QuestionnaireDescribedRule) {
  return rule.conditions.map(describeCondition).join(rule.match === "all" ? " e " : " oppure ");
}

export function describeQuestionnaireFigureBase(
  definition: QuestionnaireDefinition,
  fieldId: string,
) {
  const fields = new Map(
    definition.steps.flatMap((step) => step.fields).map((field) => [field.id, field]),
  );
  const step = definition.steps.find((item) => item.fields.some((field) => field.id === fieldId));
  const field = fields.get(fieldId);
  if (!step || !field) return "";
  const rules = [step.visibleWhen, field.visibleWhen].flatMap((rule) =>
    rule ? [describeQuestionnaireRule(rule, fields, getQuestionnaireOtherLabel)] : [],
  );
  const described = rules.map(describeRule).filter(Boolean);
  return described.length === 0
    ? "Base: chi ha risposto alla domanda"
    : `Base: chi ${described.join(" e ")}`;
}
