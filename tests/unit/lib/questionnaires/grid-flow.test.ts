import { describe, expect, it } from "vitest";

import {
  formatAnswerForReview,
  getEstimatedMinutes,
  normalizeAnswersForSubmission,
  validateStepAnswers,
} from "@/lib/questionnaires/flow";
import { questionnaireDefinitionSchema } from "@/lib/server/modules/questionnaires/schema/definition";

const ids = {
  step: "00000000-0000-4000-8000-000000000001",
  grid: "00000000-0000-4000-8000-000000000002",
  rowOne: "00000000-0000-4000-8000-000000000003",
  rowTwo: "00000000-0000-4000-8000-000000000004",
  low: "00000000-0000-4000-8000-000000000005",
  high: "00000000-0000-4000-8000-000000000006",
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
      fields: [
        {
          id: ids.grid,
          type: "grid",
          label: "Quanto sei soddisfatto di",
          required: true,
          rows: [
            { id: ids.rowOne, label: "Il lavoro" },
            { id: ids.rowTwo, label: "L'organizzazione" },
          ],
          columns: [
            { id: ids.low, label: "Poco" },
            { id: ids.high, label: "Molto" },
          ],
        },
      ],
    },
  ],
});
const step = definition.steps[0];
const grid = step.fields[0];

describe("grid fill-in flow", () => {
  it("asks to answer every row of a required grid", () => {
    expect(validateStepAnswers(definition, step, {})).toEqual({
      [ids.grid]: "Campo obbligatorio.",
    });
    expect(
      validateStepAnswers(definition, step, { [ids.grid]: { [ids.rowOne]: ids.low } }),
    ).toEqual({ [ids.grid]: "Rispondi per ogni riga." });
    expect(
      validateStepAnswers(definition, step, {
        [ids.grid]: { [ids.rowOne]: ids.low, [ids.rowTwo]: ids.high },
      }),
    ).toEqual({});
  });

  it("drops empty grid answers before submission", () => {
    expect(normalizeAnswersForSubmission(definition, { [ids.grid]: {} })).toEqual({});
  });

  it("formats the review one row per line", () => {
    expect(formatAnswerForReview(grid, { [ids.rowOne]: ids.low, [ids.rowTwo]: ids.high })).toBe(
      "Il lavoro: Poco\nL'organizzazione: Molto",
    );
    expect(formatAnswerForReview(grid, {})).toBeNull();
  });

  it("weighs grids by their rows in the estimated time", () => {
    expect(getEstimatedMinutes(definition)).toBe(1);
  });
});
