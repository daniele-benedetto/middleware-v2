import type { QuestionnaireDefinition } from "@/lib/server/modules/questionnaires/schema/definition";

export function toQuestionnaireStructure(definition: QuestionnaireDefinition) {
  return {
    version: definition.version,
    alternateWording: definition.alternateWording,
    steps: definition.steps.map((step) => ({
      ...step,
      fields: step.fields.map((field) => {
        const { publicResults: _publicResults, ...structure } = field;
        if ("resultsOrder" in structure) {
          const { resultsOrder: _resultsOrder, ...withoutOrder } = structure;
          return withoutOrder;
        }
        return structure;
      }),
    })),
  };
}
