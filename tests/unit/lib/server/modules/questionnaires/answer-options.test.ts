import { formatAnswerForReview } from "@/lib/questionnaires/flow";
import { createQuestionnaireResponsesCsv } from "@/lib/server/modules/questionnaires/csv";
import {
  createQuestionnaireAnswersSchema,
  matchesQuestionnaireRule,
  questionnaireDefinitionSchema,
} from "@/lib/server/modules/questionnaires/schema/definition";
import { aggregateQuestionnaireAnalysisField } from "@/lib/server/modules/questionnaires/service/analysis";

const ids = {
  step: "00000000-0000-4000-8000-000000000001",
  resources: "00000000-0000-4000-8000-000000000002",
  money: "00000000-0000-4000-8000-000000000003",
  time: "00000000-0000-4000-8000-000000000004",
  none: "00000000-0000-4000-8000-000000000005",
  hours: "00000000-0000-4000-8000-000000000006",
  undefinedSchedule: "00000000-0000-4000-8000-000000000007",
  unknown: "00000000-0000-4000-8000-000000000008",
};

const definition = questionnaireDefinitionSchema.parse({
  version: 1,
  copy: {
    progressLabel: "Avanzamento",
    backLabel: "Indietro",
    nextLabel: "Avanti",
    submitLabel: "Invia",
    requiredFieldsMessage: "Obbligatorio",
    resumeMessage: "Riprendi",
    successTitle: "Grazie",
    successMessage: "Ricevuto",
    alreadySubmittedTitle: "Gia inviato",
    alreadySubmittedMessage: "Hai gia risposto",
    closedTitle: "Chiuso",
    closedMessage: "Non disponibile",
    resultsTitle: "Risultati",
    resultsEmptyMessage: "Vuoto",
  },
  steps: [
    {
      id: ids.step,
      title: "Lavoro",
      fields: [
        {
          id: ids.resources,
          type: "multipleChoice",
          label: "Quali risorse mancano?",
          required: true,
          allowOther: true,
          options: [
            { id: ids.money, label: "Soldi" },
            { id: ids.time, label: "Tempo" },
            { id: ids.none, label: "Nessuna", exclusive: true },
          ],
        },
        {
          id: ids.hours,
          type: "decimal",
          label: "Ore previste",
          required: true,
          min: 0,
          max: 168,
          alternatives: [
            { id: ids.undefinedSchedule, label: "Non ho un orario definito" },
            { id: ids.unknown, label: "Non lo so" },
          ],
        },
      ],
    },
  ],
});
const [resourcesField, hoursField] = definition.steps[0].fields;
const schema = createQuestionnaireAnswersSchema(definition);

describe("exclusive choice options", () => {
  it("accepts an exclusive option on its own", () => {
    expect(schema.safeParse({ [ids.resources]: [ids.none], [ids.hours]: 0 }).success).toBe(true);
  });

  it("rejects an exclusive option combined with others or with Altro", () => {
    expect(
      schema.safeParse({ [ids.resources]: [ids.none, ids.money], [ids.hours]: 1 }).success,
    ).toBe(false);
    expect(
      schema.safeParse({ [ids.resources]: [ids.none, { other: "Spazi" }], [ids.hours]: 1 }).success,
    ).toBe(false);
  });

  it("still allows several non-exclusive options together", () => {
    expect(
      schema.safeParse({ [ids.resources]: [ids.money, ids.time], [ids.hours]: 2.5 }).success,
    ).toBe(true);
  });
});

describe("number alternatives", () => {
  it("accepts zero, decimals and declared alternatives, but not unknown strings", () => {
    const answer = (hours: unknown) =>
      schema.safeParse({ [ids.resources]: [ids.money], [ids.hours]: hours }).success;
    expect(answer(0)).toBe(true);
    expect(answer(2.5)).toBe(true);
    expect(answer(ids.undefinedSchedule)).toBe(true);
    expect(answer(ids.money)).toBe(false);
    expect(answer(200)).toBe(false);
  });

  it("counts an alternative as answered but never as a number", () => {
    const answered = { fieldId: ids.hours, operator: "answered" as const };
    const atLeastZero = { fieldId: ids.hours, operator: "greaterThanOrEqual" as const, value: 0 };
    const answers = { [ids.hours]: ids.unknown };
    expect(matchesQuestionnaireRule(definition, answers, answered)).toBe(true);
    expect(matchesQuestionnaireRule(definition, answers, atLeastZero)).toBe(false);
  });

  it("keeps alternatives out of the numeric statistics and counts them apart", () => {
    const analysis = aggregateQuestionnaireAnalysisField(hoursField, [
      { answers: { [ids.hours]: 0 } },
      { answers: { [ids.hours]: 10 } },
      { answers: { [ids.hours]: ids.undefinedSchedule } },
      { answers: { [ids.hours]: ids.undefinedSchedule } },
    ]);
    expect(analysis).toMatchObject({
      kind: "number",
      responseCount: 4,
      average: 5,
      minimum: 0,
      maximum: 10,
      alternatives: [
        { id: ids.undefinedSchedule, count: 2, percentage: 50 },
        { id: ids.unknown, count: 0, percentage: 0 },
      ],
    });
  });

  it("shows the alternative label in the review and in the CSV", () => {
    expect(formatAnswerForReview(hoursField, ids.undefinedSchedule)).toBe(
      "Non ho un orario definito",
    );
    expect(formatAnswerForReview(hoursField, 0)).toBe("0");
    const csv = createQuestionnaireResponsesCsv([
      {
        id: "00000000-0000-4000-8000-000000000101",
        schemaVersion: 1,
        definitionSnapshot: definition,
        submittedAt: new Date("2026-09-01T10:00:00.000Z"),
        answers: { [ids.resources]: [ids.none], [ids.hours]: ids.unknown },
      },
    ]);
    expect(csv).toContain('"Nessuna","Non lo so"');
    expect(resourcesField.type).toBe("multipleChoice");
  });
});
