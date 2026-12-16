import { createQuestionnaireResponsesCsv } from "@/lib/server/modules/questionnaires/csv";
import {
  createQuestionnaireAnswersSchema,
  matchesQuestionnaireRule,
  questionnaireDefinitionSchema,
} from "@/lib/server/modules/questionnaires/schema/definition";
import { toPublicQuestionnaireAnalysis } from "@/lib/server/modules/questionnaires/service/analysis";
import { summarizeQuestionnaireFields } from "@/lib/server/modules/questionnaires/service/summary";
import { questionnaireSearchText } from "@/lib/server/modules/search/projection/questionnaire-text";

const ids = {
  questionnaire: "00000000-0000-4000-8000-000000000001",
  step: "00000000-0000-4000-8000-000000000002",
  grid: "00000000-0000-4000-8000-000000000003",
  rowOne: "00000000-0000-4000-8000-000000000004",
  rowTwo: "00000000-0000-4000-8000-000000000005",
  never: "00000000-0000-4000-8000-000000000006",
  often: "00000000-0000-4000-8000-000000000007",
  followUp: "00000000-0000-4000-8000-000000000008",
};

const copy = {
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
};

function definition(required = true) {
  return questionnaireDefinitionSchema.parse({
    version: 1,
    copy,
    steps: [
      {
        id: ids.step,
        title: "Lavoro",
        fields: [
          {
            id: ids.grid,
            type: "grid",
            label: "Quanto spesso hai bisogno di",
            required,
            publicResults: true,
            rows: [
              { id: ids.rowOne, label: "Gestire tensioni" },
              { id: ids.rowTwo, label: "Gestire emozioni" },
            ],
            columns: [
              { id: ids.never, label: "Mai" },
              { id: ids.often, label: "Spesso" },
            ],
          },
          {
            id: ids.followUp,
            type: "text",
            label: "Racconta",
            visibleWhen: { fieldId: ids.grid, operator: "answered" },
          },
        ],
      },
    ],
  });
}

describe("grid field definition", () => {
  it("rejects row ids that collide with field ids", () => {
    const parsed = definition();
    const result = questionnaireDefinitionSchema.safeParse({
      ...parsed,
      steps: [
        {
          ...parsed.steps[0],
          fields: [
            {
              ...parsed.steps[0].fields[0],
              rows: [{ id: ids.followUp, label: "Duplicata" }],
            },
            parsed.steps[0].fields[1],
          ],
        },
      ],
    });
    expect(result.success).toBe(false);
  });

  it("rejects duplicate column ids", () => {
    const parsed = definition();
    const grid = parsed.steps[0].fields[0];
    const result = questionnaireDefinitionSchema.safeParse({
      ...parsed,
      steps: [
        {
          ...parsed.steps[0],
          fields: [
            {
              ...grid,
              columns: [
                { id: ids.never, label: "Mai" },
                { id: ids.never, label: "Ancora mai" },
              ],
            },
          ],
        },
      ],
    });
    expect(result.success).toBe(false);
  });
});

describe("grid answers", () => {
  it("requires every row when the grid is required", () => {
    const schema = createQuestionnaireAnswersSchema(definition());
    expect(schema.safeParse({ [ids.grid]: { [ids.rowOne]: ids.never } }).success).toBe(false);
    expect(
      schema.safeParse({ [ids.grid]: { [ids.rowOne]: ids.never, [ids.rowTwo]: ids.often } }),
    ).toMatchObject({ success: true });
  });

  it("accepts partial answers when the grid is optional", () => {
    const schema = createQuestionnaireAnswersSchema(definition(false));
    expect(schema.safeParse({ [ids.grid]: { [ids.rowOne]: ids.never } }).success).toBe(true);
    expect(schema.safeParse({}).success).toBe(true);
    expect(schema.safeParse({ [ids.grid]: {} }).success).toBe(false);
  });

  it("rejects unknown rows and columns", () => {
    const schema = createQuestionnaireAnswersSchema(definition(false));
    expect(schema.safeParse({ [ids.grid]: { [ids.rowOne]: ids.rowTwo } }).success).toBe(false);
    expect(schema.safeParse({ [ids.grid]: { [ids.never]: ids.never } }).success).toBe(false);
  });

  it("can drive answered conditions", () => {
    const parsed = definition(false);
    const rule = { fieldId: ids.grid, operator: "answered" as const };
    expect(
      matchesQuestionnaireRule(parsed, { [ids.grid]: { [ids.rowOne]: ids.never } }, rule),
    ).toBe(true);
    expect(matchesQuestionnaireRule(parsed, {}, rule)).toBe(false);
  });
});

const responses = [
  {
    id: "00000000-0000-4000-8000-000000000101",
    submittedAt: new Date("2026-09-01T10:00:00.000Z"),
    answers: { [ids.grid]: { [ids.rowOne]: ids.never, [ids.rowTwo]: ids.often } },
  },
  {
    id: "00000000-0000-4000-8000-000000000102",
    submittedAt: new Date("2026-09-02T10:00:00.000Z"),
    answers: { [ids.grid]: { [ids.rowOne]: ids.often, [ids.rowTwo]: ids.often } },
  },
];

describe("grid results", () => {
  function closedRecord(records: Array<{ answers: unknown }>) {
    return {
      id: ids.questionnaire,
      title: "Chiuso",
      descriptionRich: null,
      closedAt: new Date("2026-09-08T10:00:00.000Z"),
      definition: definition(),
      responses: records,
    };
  }

  it("publishes the grid once, with rows and columns in definition order", () => {
    const analysis = toPublicQuestionnaireAnalysis(
      closedRecord(Array.from({ length: 5 }, () => responses).flat()),
    );
    expect(analysis?.fields).toHaveLength(1);
    expect(analysis?.sections[0]?.fieldIds).toEqual([ids.grid]);
    expect(analysis?.fields[0]).toEqual({
      id: ids.grid,
      label: "Quanto spesso hai bisogno di",
      description: null,
      fieldType: "grid",
      hasResponses: true,
      kind: "grid",
      columns: [
        { id: ids.never, label: "Mai" },
        { id: ids.often, label: "Spesso" },
      ],
      rows: [
        { id: ids.rowOne, label: "Gestire tensioni", percentages: [50, 50] },
        { id: ids.rowTwo, label: "Gestire emozioni", percentages: [0, 100] },
      ],
    });
  });

  it("suppresses only the rows with fewer than ten answers", () => {
    const partial = { answers: { [ids.grid]: { [ids.rowOne]: ids.never } } };
    const analysis = toPublicQuestionnaireAnalysis(
      closedRecord([
        ...Array.from({ length: 3 }, () => responses).flat(),
        ...Array.from({ length: 4 }, () => partial),
      ]),
    );
    const grid = analysis?.fields[0];
    expect(grid?.kind === "grid" ? grid.rows.map((row) => row.percentages) : []).toEqual([
      [70, 30],
      null,
    ]);
  });

  it("suppresses the whole grid when every row is under the threshold", () => {
    const analysis = toPublicQuestionnaireAnalysis(closedRecord(responses));
    expect(analysis?.fields[0]).toMatchObject({
      id: ids.grid,
      kind: "suppressed",
      fieldType: "grid",
      hasResponses: true,
    });
  });

  it("summarizes each row with its own counts", () => {
    const fields = summarizeQuestionnaireFields(definition(), responses);
    const rows = fields.filter((field) => field.id === ids.rowOne || field.id === ids.rowTwo);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ type: "singleChoice", answeredCount: 2, stepId: ids.step });
  });

  it("exports one CSV column per row", () => {
    const content = createQuestionnaireResponsesCsv(
      responses.map((response) => ({
        ...response,
        schemaVersion: 1,
        definitionSnapshot: definition(),
      })),
    );
    const [header, first] = content.split("\r\n");
    expect(header).toContain("Lavoro · Quanto spesso hai bisogno di — Gestire tensioni");
    expect(header).toContain("Lavoro · Quanto spesso hai bisogno di — Gestire emozioni");
    expect(first).toContain('"Mai","Spesso"');
  });

  it("includes rows and columns in the search text", () => {
    expect(questionnaireSearchText(definition())).toContain("Gestire emozioni");
    expect(questionnaireSearchText(definition())).toContain("Spesso");
  });
});
