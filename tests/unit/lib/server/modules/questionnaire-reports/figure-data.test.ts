import { describe, expect, it } from "vitest";

import { questionnaireFigureSpecSchema } from "@/lib/questionnaire-reports/figure-spec";
import { describeQuestionnaireFigureBase } from "@/lib/server/modules/questionnaire-reports/service/figure-base";
import { resolveDivergingPositions } from "@/lib/server/modules/questionnaire-reports/service/figure-choice";
import {
  createQuestionnaireFigureContext,
  resolveQuestionnaireFigure,
} from "@/lib/server/modules/questionnaire-reports/service/figure-data";
import { questionnaireDefinitionSchema } from "@/lib/server/modules/questionnaires/schema";

const uuid = (value: number) => `00000000-0000-4000-8000-${String(value).padStart(12, "0")}`;
const ids = {
  contract: uuid(1),
  tasks: uuid(2),
  expected: uuid(3),
  actual: uuid(4),
  often: uuid(5),
  grid: uuid(6),
  employee: uuid(10),
  freelance: uuid(11),
  unpaid: uuid(12),
  noAnswer: uuid(13),
  care: uuid(20),
  paper: uuid(21),
  never: uuid(30),
  sometimes: uuid(31),
  always: uuid(32),
  rowOne: uuid(40),
  rowTwo: uuid(41),
};

const copy = {
  progressLabel: "Progresso",
  backLabel: "Indietro",
  nextLabel: "Avanti",
  submitLabel: "Invia",
  requiredFieldsMessage: "Obbligatori",
  resumeMessage: "Riprendi",
  successTitle: "Grazie",
  successMessage: "Fatto",
  alreadySubmittedTitle: "Gia inviato",
  alreadySubmittedMessage: "Gia inviato",
  closedTitle: "Chiuso",
  closedMessage: "Chiuso",
  resultsTitle: "Risultati",
  resultsEmptyMessage: "Vuoto",
};

const definition = questionnaireDefinitionSchema.parse({
  version: 1,
  copy,
  steps: [
    {
      id: uuid(100),
      title: "Lavoro",
      fields: [
        {
          id: ids.contract,
          type: "singleChoice",
          label: "Contratto",
          options: [
            { id: ids.employee, label: "Dipendente" },
            { id: ids.freelance, label: "Partita IVA" },
            { id: ids.unpaid, label: "Non pagato" },
            { id: ids.noAnswer, label: "Preferisco non rispondere" },
          ],
        },
        {
          id: ids.tasks,
          type: "multipleChoice",
          label: "Mansioni",
          options: [
            { id: ids.care, label: "Cura" },
            { id: ids.paper, label: "Carte" },
          ],
        },
        { id: ids.expected, type: "integer", label: "Ore previste" },
        { id: ids.actual, type: "integer", label: "Ore reali" },
        {
          id: ids.often,
          type: "singleChoice",
          label: "Ti chiedono di più?",
          visibleWhen: { fieldId: ids.contract, operator: "equals", value: ids.employee },
          options: [
            { id: ids.never, label: "Mai" },
            { id: ids.sometimes, label: "A volte" },
            { id: ids.always, label: "Sempre" },
          ],
        },
        {
          id: ids.grid,
          type: "grid",
          label: "Quanto spesso",
          rows: [
            { id: ids.rowOne, label: "Riunioni" },
            { id: ids.rowTwo, label: "Turni" },
          ],
          columns: [
            { id: ids.never, label: "Mai" },
            { id: ids.always, label: "Sempre" },
          ],
        },
      ],
    },
  ],
});

const responses = [
  {
    answers: {
      [ids.contract]: ids.employee,
      [ids.tasks]: [ids.care, ids.paper],
      [ids.expected]: 20,
      [ids.actual]: 26,
      [ids.often]: ids.always,
      [ids.grid]: { [ids.rowOne]: ids.always, [ids.rowTwo]: ids.never },
    },
  },
  {
    answers: {
      [ids.contract]: ids.employee,
      [ids.tasks]: [ids.care],
      [ids.expected]: 30,
      [ids.actual]: 30,
      [ids.often]: ids.sometimes,
      [ids.grid]: { [ids.rowOne]: ids.always, [ids.rowTwo]: ids.always },
    },
  },
  {
    answers: {
      [ids.contract]: ids.unpaid,
      [ids.tasks]: [ids.paper],
      [ids.expected]: 10,
      [ids.actual]: 18,
    },
  },
  { answers: { [ids.contract]: ids.noAnswer, [ids.tasks]: [ids.care] } },
];

const context = createQuestionnaireFigureContext(definition, responses);

function spec(overrides: Record<string, unknown>) {
  return questionnaireFigureSpecSchema.parse({
    version: 1,
    figureId: "figura",
    chart: "rankedBars",
    fieldId: ids.contract,
    ...overrides,
  });
}

describe("resolveQuestionnaireFigure", () => {
  it("drops excluded options from the single choice base", () => {
    const figure = resolveQuestionnaireFigure(
      spec({ chart: "columns", excludedOptionIds: [ids.noAnswer] }),
      context,
    );
    expect(figure.data).toEqual({
      kind: "bars",
      multiple: false,
      items: [
        { id: ids.employee, label: "Dipendente", percentage: 67, highlighted: false, muted: false },
        {
          id: ids.freelance,
          label: "Partita IVA",
          percentage: 0,
          highlighted: false,
          muted: false,
        },
        { id: ids.unpaid, label: "Non pagato", percentage: 33, highlighted: false, muted: false },
      ],
    });
  });

  it("keeps multiple choice percentages relative to every respondent", () => {
    const figure = resolveQuestionnaireFigure(spec({ fieldId: ids.tasks }), context);
    expect(figure.data.kind === "bars" && figure.data.items.map((item) => item.percentage)).toEqual(
      [75, 50],
    );
  });

  it("splits ordered answers around the middle option", () => {
    const figure = resolveQuestionnaireFigure(
      spec({ chart: "diverging", fieldId: ids.often }),
      context,
    );
    expect(figure.data.kind).toBe("diverging");
    if (figure.data.kind !== "diverging") return;
    expect(figure.data.rows[0].segments).toEqual([
      { label: "Mai", percentage: 0, side: "left", step: 0 },
      { label: "A volte", percentage: 50, side: "neutral", step: 0 },
      { label: "Sempre", percentage: 50, side: "right", step: 0 },
    ]);
  });

  it("pairs two numeric answers for the scatter plot", () => {
    const figure = resolveQuestionnaireFigure(
      spec({ chart: "scatter", fieldId: ids.expected, secondFieldId: ids.actual }),
      context,
    );
    expect(figure.data).toMatchObject({
      kind: "scatter",
      points: [
        { x: 20, y: 26 },
        { x: 30, y: 30 },
        { x: 10, y: 18 },
      ],
      median: { x: 20, y: 26 },
      aboveShare: 67,
      medianDifference: 6,
      axisMinimum: 10,
      axisMaximum: 30,
    });
  });

  it("compares two groups of a cross-tab", () => {
    const figure = resolveQuestionnaireFigure(
      spec({
        chart: "dumbbell",
        fieldId: ids.tasks,
        secondFieldId: ids.contract,
        groupOptionIds: [ids.employee, ids.unpaid],
      }),
      context,
    );
    expect(figure.data).toEqual({
      kind: "dumbbell",
      groups: ["Dipendente", "Non pagato"],
      rows: [
        { id: ids.care, label: "Cura", first: 100, second: 0 },
        { id: ids.paper, label: "Carte", first: 50, second: 100 },
      ],
    });
  });

  it("builds a heatmap from grid rows", () => {
    const figure = resolveQuestionnaireFigure(
      spec({ chart: "heatmap", fieldId: ids.grid }),
      context,
    );
    expect(figure.data).toEqual({
      kind: "heatmap",
      columns: [
        { id: ids.never, label: "Mai" },
        { id: ids.always, label: "Sempre" },
      ],
      rows: [
        { id: ids.rowOne, label: "Riunioni", percentages: [0, 100] },
        { id: ids.rowTwo, label: "Turni", percentages: [50, 50] },
      ],
    });
  });

  it("reports why a figure cannot be drawn", () => {
    expect(resolveQuestionnaireFigure(spec({ fieldId: uuid(999) }), context).data).toEqual({
      kind: "unavailable",
      reason: "missingField",
    });
    expect(resolveQuestionnaireFigure(spec({ chart: "histogram" }), context).data).toEqual({
      kind: "unavailable",
      reason: "incompatibleChart",
    });
    expect(
      resolveQuestionnaireFigure(spec({ chart: "scatter", fieldId: ids.expected }), context).data,
    ).toEqual({ kind: "unavailable", reason: "missingSecondField" });
  });

  it("never exposes respondent counts", () => {
    const figure = resolveQuestionnaireFigure(spec({ chart: "waffle" }), context);
    expect(JSON.stringify(figure)).not.toMatch(/"count"|"total"|"base"/);
  });
});

describe("resolveDivergingPositions", () => {
  it("splits an even scale in two halves when no neutral option is set", () => {
    expect(resolveDivergingPositions(["a", "b", "c", "d"], null)).toEqual([
      { side: "left", step: 1 },
      { side: "left", step: 0 },
      { side: "right", step: 0 },
      { side: "right", step: 1 },
    ]);
  });

  it("uses the chosen neutral option", () => {
    expect(resolveDivergingPositions(["a", "b", "c"], "c")).toEqual([
      { side: "left", step: 1 },
      { side: "left", step: 0 },
      { side: "neutral", step: 0 },
    ]);
  });
});

describe("describeQuestionnaireFigureBase", () => {
  it("describes the people who saw a conditional question", () => {
    expect(describeQuestionnaireFigureBase(definition, ids.often)).toBe(
      "Base: chi ha risposto «Dipendente» a “Contratto”",
    );
    expect(describeQuestionnaireFigureBase(definition, ids.contract)).toBe(
      "Base: chi ha risposto alla domanda",
    );
  });
});
