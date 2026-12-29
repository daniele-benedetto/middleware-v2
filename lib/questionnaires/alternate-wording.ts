import type {
  QuestionnaireAlternateTexts,
  QuestionnaireField,
  QuestionnaireStep,
} from "@/lib/server/modules/questionnaires/schema/definition";

function rewordLabel<T extends { id: string; label: string }>(
  item: T,
  texts: QuestionnaireAlternateTexts,
): T {
  const label = texts[item.id]?.label;
  return label ? { ...item, label } : item;
}

export function rewordField(
  field: QuestionnaireField,
  texts: QuestionnaireAlternateTexts,
): QuestionnaireField {
  const description = texts[field.id]?.description || field.description;
  const reworded = { ...rewordLabel(field, texts), description };
  const rewordAll = <T extends { id: string; label: string }>(items: T[]) =>
    items.map((item) => rewordLabel(item, texts));

  switch (reworded.type) {
    case "singleChoice":
    case "multipleChoice":
      return { ...reworded, options: rewordAll(reworded.options) };
    case "integer":
    case "decimal":
      return reworded.alternatives
        ? { ...reworded, alternatives: rewordAll(reworded.alternatives) }
        : reworded;
    case "grid":
      return {
        ...reworded,
        rows: rewordAll(reworded.rows),
        columns: rewordAll(reworded.columns),
      };
    default:
      return reworded;
  }
}

export function rewordStep(
  step: QuestionnaireStep,
  texts: QuestionnaireAlternateTexts,
): QuestionnaireStep {
  return {
    ...step,
    title: texts[step.id]?.label || step.title,
    description: texts[step.id]?.description || step.description,
  };
}
