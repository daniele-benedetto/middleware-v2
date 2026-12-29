import {
  getQuestionnaireReviewSections,
  getVisibleQuestionnaireSteps,
  normalizeAnswersForSubmission,
} from "@/lib/questionnaires/flow";
import {
  clearInvalidQuestionnaireConditions,
  questionnaireDefinitionSchema,
} from "@/lib/server/modules/questionnaires/schema/definition";
import { baseCopy } from "@/scripts/questionnaires/builder";

const uuid = (index: number) => `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
const [stepId, whenId, nowId, beforeId, hoursId, noneId, trainingId, paidId] = [
  1, 2, 3, 4, 5, 6, 7, 8,
].map(uuid);

const definition = questionnaireDefinitionSchema.parse({
  version: 1,
  copy: { ...baseCopy, successTitle: "Grazie", successMessage: "Inviato." },
  steps: [
    {
      id: stepId,
      title: "Lavoro",
      description: "Pensa a oggi.",
      fields: [
        {
          id: whenId,
          type: "singleChoice",
          label: "Lavori?",
          options: [
            { id: nowId, label: "Sì" },
            { id: beforeId, label: "In passato" },
          ],
        },
        {
          id: hoursId,
          type: "decimal",
          label: "Quante ore fai?",
          description: "A settimana.",
          alternatives: [{ id: noneId, label: "Non ho ore" }],
        },
        {
          id: trainingId,
          type: "singleChoice",
          label: "Ti formano?",
          options: [{ id: paidId, label: "Mi pagano" }],
        },
      ],
    },
  ],
  alternateWording: {
    when: { fieldId: whenId, operator: "isOneOf", value: [beforeId] },
    texts: {
      [stepId]: { description: "Pensa ad allora." },
      [hoursId]: { label: "Quante ore facevi?" },
      [noneId]: { label: "Non avevo ore" },
      [paidId]: { label: "Mi pagavano" },
    },
  },
});

const answersOf = (when: string) => ({
  [whenId]: when,
  [hoursId]: noneId,
  [trainingId]: paidId,
});

describe("alternate wording", () => {
  it("keeps the normal texts when the condition does not hold", () => {
    const [visible] = getVisibleQuestionnaireSteps(definition, answersOf(nowId));
    expect(visible.step.description).toBe("Pensa a oggi.");
    expect(visible.fields.map((field) => field.label)).toEqual([
      "Lavori?",
      "Quante ore fai?",
      "Ti formano?",
    ]);
  });

  it("rewords only what has an alternative text", () => {
    const [visible] = getVisibleQuestionnaireSteps(definition, answersOf(beforeId));
    expect(visible.step).toMatchObject({ title: "Lavoro", description: "Pensa ad allora." });
    expect(visible.fields[1]).toMatchObject({
      label: "Quante ore facevi?",
      description: "A settimana.",
    });
    expect(visible.fields[2].label).toBe("Ti formano?");
  });

  it("shows the reworded answers in the review and submits the same ids", () => {
    const [section] = getQuestionnaireReviewSections(definition, answersOf(beforeId));
    expect(section.items.map((item) => item.answer)).toEqual([
      "In passato",
      "Non avevo ore",
      "Mi pagavano",
    ]);
    expect(normalizeAnswersForSubmission(definition, answersOf(beforeId))).toEqual(
      answersOf(beforeId),
    );
  });

  it("rejects a condition on an unknown question", () => {
    const broken = {
      ...definition,
      alternateWording: {
        ...definition.alternateWording,
        when: { fieldId: uuid(99), operator: "answered" },
      },
    };
    expect(questionnaireDefinitionSchema.safeParse(broken).success).toBe(false);
  });

  it("keeps the texts when the question behind the condition is removed", () => {
    const [step] = definition.steps;
    const cleaned = clearInvalidQuestionnaireConditions({
      ...definition,
      steps: [{ ...step, fields: step.fields.slice(1) }],
    });
    expect(cleaned.alternateWording?.when).toBeUndefined();
    expect(cleaned.alternateWording?.texts).toEqual(definition.alternateWording?.texts);
  });
});
