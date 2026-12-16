import {
  QUESTIONNAIRE_OTHER_OPTION_ID,
  questionnaireDefinitionSchema,
} from "@/lib/server/modules/questionnaires/schema/definition";
import {
  aggregateQuestionnaireAnalysisField,
  toPublicQuestionnaireAnalysis,
} from "@/lib/server/modules/questionnaires/service/analysis";
import { QUESTIONNAIRE_PUBLIC_MIN_RESPONSES } from "@/lib/server/modules/questionnaires/service/public-analysis";
import { summarizeQuestionnaireFields } from "@/lib/server/modules/questionnaires/service/summary";

const ids = {
  questionnaire: "00000000-0000-4000-8000-000000000001",
  choice: "00000000-0000-4000-8000-000000000002",
  optionOne: "00000000-0000-4000-8000-000000000003",
  optionTwo: "00000000-0000-4000-8000-000000000004",
  text: "00000000-0000-4000-8000-000000000005",
  scale: "00000000-0000-4000-8000-000000000006",
  decimal: "00000000-0000-4000-8000-000000000008",
  date: "00000000-0000-4000-8000-000000000009",
  boolean: "00000000-0000-4000-8000-000000000010",
  multiple: "00000000-0000-4000-8000-000000000011",
  url: "00000000-0000-4000-8000-000000000012",
  optionThree: "00000000-0000-4000-8000-000000000013",
};

function record() {
  return {
    id: ids.questionnaire,
    title: "Questionario chiuso",
    descriptionRich: null,
    closedAt: new Date("2026-09-08T10:00:00.000Z"),
    definition: {
      version: 1 as const,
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
          id: "00000000-0000-4000-8000-000000000007",
          fields: [
            {
              id: ids.choice,
              type: "singleChoice" as const,
              label: "Scelta pubblica",
              publicResults: true,
              options: [
                { id: ids.optionOne, label: "Uno" },
                { id: ids.optionTwo, label: "Due" },
              ],
            },
            {
              id: ids.text,
              type: "textarea" as const,
              label: "Testo privato",
              publicResults: true,
            },
            {
              id: ids.scale,
              type: "scale" as const,
              label: "Scala pubblica",
              publicResults: true,
              min: 1,
              max: 3,
            },
          ],
        },
      ],
    },
    responses: [
      { answers: { [ids.choice]: ids.optionOne, [ids.text]: "Dato sensibile", [ids.scale]: 1 } },
      { answers: { [ids.choice]: ids.optionTwo, [ids.text]: "Altro dato", [ids.scale]: 3 } },
    ],
  };
}

type TestRecord = Parameters<typeof toPublicQuestionnaireAnalysis>[0];

function repeatResponses<T extends TestRecord>(source: T, times: number): T {
  return { ...source, responses: Array.from({ length: times }, () => source.responses).flat() };
}

function withFullAggregates(source: TestRecord) {
  const definition = questionnaireDefinitionSchema.parse(source.definition);
  const fields = definition.steps
    .flatMap((step) => step.fields)
    .filter((field) => field.publicResults)
    .map((field) => aggregateQuestionnaireAnalysisField(field, source.responses))
    .filter((field) => field !== null);
  return { ...toPublicQuestionnaireAnalysis(source), fields };
}

describe("toPublicQuestionnaireAnalysis", () => {
  it("returns only aggregate data for supported public fields", () => {
    const analysis = withFullAggregates(record());

    expect(analysis).toMatchObject({ id: ids.questionnaire, analysisVersion: 1 });
    expect(analysis).toMatchObject({
      fields: [
        {
          id: ids.choice,
          label: "Scelta pubblica",
          description: null,
          kind: "choice",
          responseCount: 2,
          multiple: false,
          options: [
            { label: "Uno", count: 1, percentage: 50 },
            { label: "Due", count: 1, percentage: 50 },
          ],
        },
        {
          id: ids.scale,
          label: "Scala pubblica",
          description: null,
          kind: "number",
          responseCount: 2,
          minimum: 1,
          maximum: 3,
          average: 2,
          discrete: true,
          distribution: [
            { minimum: 1, maximum: 1, count: 1 },
            { minimum: 2, maximum: 2, count: 0 },
            { minimum: 3, maximum: 3, count: 1 },
          ],
        },
      ],
    });
    expect(JSON.stringify(analysis)).not.toContain("Dato sensibile");
  });

  it("creates safe histogram and temporal aggregates", () => {
    const source = record();
    const analysis = withFullAggregates({
      ...source,
      definition: {
        ...source.definition,
        steps: [
          {
            id: "00000000-0000-4000-8000-000000000007",
            fields: [
              {
                id: ids.decimal,
                type: "decimal",
                label: "Valore pubblico",
                publicResults: true,
              },
              {
                id: ids.date,
                type: "date",
                label: "Data pubblica",
                publicResults: true,
              },
              {
                id: ids.boolean,
                type: "boolean",
                label: "Risposta pubblica",
                publicResults: true,
                trueLabel: "Si",
                falseLabel: "No",
              },
            ],
          },
        ],
      },
      responses: [
        {
          answers: {
            [ids.decimal]: 1.1,
            [ids.date]: "2026-01-01",
            [ids.boolean]: true,
          },
        },
        {
          answers: {
            [ids.decimal]: 1.2,
            [ids.date]: "2026-01-03",
            [ids.boolean]: false,
          },
        },
        {
          answers: {
            [ids.decimal]: 1.3,
            [ids.date]: "2026-01-05",
            [ids.boolean]: true,
          },
        },
        {
          answers: {
            [ids.decimal]: 1.4,
            [ids.date]: "2026-01-07",
            [ids.boolean]: true,
          },
        },
      ],
    });

    expect(analysis).toMatchObject({
      fields: [
        {
          id: ids.decimal,
          label: "Valore pubblico",
          description: null,
          kind: "number",
          responseCount: 4,
          minimum: 1.1,
          maximum: 1.4,
          average: 1.25,
          discrete: false,
          distribution: [
            { minimum: 1, maximum: 1.2, count: 1 },
            { minimum: 1.2, maximum: 1.4, count: 2 },
            { minimum: 1.4, maximum: 1.6, count: 1 },
          ],
        },
        {
          id: ids.date,
          label: "Data pubblica",
          description: null,
          kind: "date",
          responseCount: 4,
          minimum: "2026-01-01",
          maximum: "2026-01-07",
          distribution: [
            { date: "2026-01-01", count: 1 },
            { date: "2026-01-03", count: 1 },
            { date: "2026-01-05", count: 1 },
            { date: "2026-01-07", count: 1 },
          ],
        },
        {
          id: ids.boolean,
          label: "Risposta pubblica",
          description: null,
          kind: "boolean",
          responseCount: 4,
          trueLabel: "Si",
          falseLabel: "No",
          trueCount: 3,
          falseCount: 1,
        },
      ],
    });
  });

  it("uses field respondents for multiple-choice percentages and excludes URLs", () => {
    const source = record();
    const analysis = withFullAggregates({
      ...source,
      definition: {
        ...source.definition,
        steps: [
          {
            id: "00000000-0000-4000-8000-000000000007",
            fields: [
              {
                id: ids.multiple,
                type: "multipleChoice",
                label: "Opzioni",
                publicResults: true,
                options: [
                  { id: ids.optionOne, label: "Uno" },
                  { id: ids.optionTwo, label: "Due" },
                  { id: ids.optionThree, label: "Tre" },
                ],
              },
              {
                id: ids.url,
                type: "url",
                label: "URL privato",
                publicResults: true,
              },
            ],
          },
        ],
      },
      responses: [
        {
          answers: {
            [ids.multiple]: [ids.optionOne, ids.optionTwo],
            [ids.url]: "https://one.test",
          },
        },
        { answers: { [ids.multiple]: [ids.optionOne], [ids.url]: "https://two.test" } },
        { answers: { [ids.multiple]: "invalid", [ids.url]: "https://three.test" } },
      ],
    });

    expect(analysis?.fields).toMatchObject([
      {
        id: ids.multiple,
        responseCount: 2,
        missingCount: 0,
        multiple: true,
        options: [
          { id: ids.optionOne, count: 2, percentage: 100, rank: 1 },
          { id: ids.optionTwo, count: 1, percentage: 50, rank: 2 },
          { id: ids.optionThree, count: 0, percentage: 0, rank: 3 },
        ],
      },
    ]);
    expect(JSON.stringify(analysis)).not.toContain("https://");
  });

  describe("choice results order", () => {
    function ordinalRecord(resultsOrder?: "frequency" | "definition") {
      const source = record();
      return {
        ...source,
        definition: {
          ...source.definition,
          steps: [
            {
              id: "00000000-0000-4000-8000-000000000007",
              fields: [
                {
                  id: ids.choice,
                  type: "singleChoice" as const,
                  label: "Quanto spesso?",
                  publicResults: true,
                  ...(resultsOrder ? { resultsOrder } : {}),
                  options: [
                    { id: ids.optionOne, label: "Mai" },
                    { id: ids.optionTwo, label: "A volte" },
                    { id: ids.optionThree, label: "Spesso" },
                  ],
                },
              ],
            },
          ],
        },
        responses: [
          { answers: { [ids.choice]: ids.optionThree } },
          { answers: { [ids.choice]: ids.optionThree } },
          { answers: { [ids.choice]: ids.optionThree } },
          { answers: { [ids.choice]: ids.optionTwo } },
          { answers: { [ids.choice]: ids.optionTwo } },
          { answers: { [ids.choice]: ids.optionOne } },
        ],
      };
    }

    it("sorts options by frequency when the setting is absent", () => {
      const analysis = withFullAggregates(ordinalRecord());

      expect(analysis?.fields).toMatchObject([
        {
          resultsOrder: "frequency",
          options: [
            { label: "Spesso", count: 3, rank: 1 },
            { label: "A volte", count: 2, rank: 2 },
            { label: "Mai", count: 1, rank: 3 },
          ],
        },
      ]);
      expect(withFullAggregates(ordinalRecord("frequency"))?.fields).toEqual(analysis?.fields);
    });

    it("keeps the authored order and a frequency rank when set to definition", () => {
      const analysis = withFullAggregates(ordinalRecord("definition"));

      expect(analysis?.fields).toMatchObject([
        {
          resultsOrder: "definition",
          options: [
            { label: "Mai", count: 1, percentage: 16.67, rank: 3 },
            { label: "A volte", count: 2, percentage: 33.33, rank: 2 },
            { label: "Spesso", count: 3, percentage: 50, rank: 1 },
          ],
        },
      ]);
    });
  });
});

describe("toPublicQuestionnaireAnalysis: Altro and conditional fields", () => {
  const detail = "00000000-0000-4000-8000-000000000021";

  function otherRecord(resultsOrder?: "definition") {
    const source = record();
    return {
      ...source,
      definition: {
        ...source.definition,
        steps: [
          {
            id: "00000000-0000-4000-8000-000000000007",
            fields: [
              {
                id: ids.choice,
                type: "singleChoice" as const,
                label: "Scelta",
                publicResults: true,
                allowOther: true,
                otherLabel: "Altro (specificare)",
                ...(resultsOrder ? { resultsOrder } : {}),
                options: [
                  { id: ids.optionOne, label: "Uno" },
                  { id: ids.optionTwo, label: "Due" },
                ],
              },
              {
                id: ids.multiple,
                type: "multipleChoice" as const,
                label: "Multipla",
                publicResults: true,
                allowOther: true,
                options: [{ id: ids.optionThree, label: "Tre" }],
              },
              {
                id: detail,
                type: "scale" as const,
                label: "Solo se Uno",
                publicResults: true,
                min: 1,
                max: 3,
                visibleWhen: {
                  fieldId: ids.choice,
                  operator: "equals" as const,
                  value: ids.optionOne,
                },
              },
            ],
          },
        ],
      },
      responses: [
        {
          answers: {
            [ids.choice]: { other: "Testo riservato" },
            [ids.multiple]: [ids.optionThree],
          },
        },
        {
          answers: {
            [ids.choice]: { other: "Secondo testo" },
            [ids.multiple]: [ids.optionThree, { other: "Quattro" }],
          },
        },
        { answers: { [ids.choice]: ids.optionOne, [detail]: 2 } },
        { answers: {} },
      ],
    };
  }

  it("adds a synthetic Altro option with count, percentage and rank", () => {
    const analysis = withFullAggregates(otherRecord());
    const [choice, multiple] = analysis?.fields ?? [];

    expect(choice).toMatchObject({ kind: "choice", responseCount: 3, missingCount: 1 });
    expect(choice?.kind === "choice" ? choice.options : []).toEqual([
      {
        id: QUESTIONNAIRE_OTHER_OPTION_ID,
        label: "Altro (specificare)",
        count: 2,
        percentage: 66.67,
        rank: 1,
        isOther: true,
      },
      { id: ids.optionOne, label: "Uno", count: 1, percentage: 33.33, rank: 2 },
      { id: ids.optionTwo, label: "Due", count: 0, percentage: 0, rank: 3 },
    ]);
    expect(multiple?.kind === "choice" ? multiple.options : []).toEqual([
      { id: ids.optionThree, label: "Tre", count: 2, percentage: 100, rank: 1 },
      {
        id: QUESTIONNAIRE_OTHER_OPTION_ID,
        label: "Altro",
        count: 1,
        percentage: 50,
        rank: 2,
        isOther: true,
      },
    ]);
  });

  it("keeps Altro last in the authored order", () => {
    const analysis = toPublicQuestionnaireAnalysis(repeatResponses(otherRecord("definition"), 5));
    const choice = analysis?.fields[0];

    expect(choice?.kind === "choice" ? choice.options.map((option) => option.id) : []).toEqual([
      ids.optionOne,
      ids.optionTwo,
      QUESTIONNAIRE_OTHER_OPTION_ID,
    ]);
  });

  it("never exposes how many people answered", () => {
    const analysis = toPublicQuestionnaireAnalysis(repeatResponses(otherRecord(), 5));
    const serialized = JSON.stringify(analysis);

    expect(serialized).not.toMatch(/"(count|responseCount|missingCount|trueCount|falseCount)"/);
    for (const field of analysis?.fields ?? []) {
      for (const key of ["minimum", "maximum", "q1", "q3", "iqr"]) {
        expect(field).not.toHaveProperty(key);
      }
    }
    expect(analysis?.fields.every((field) => field.hasResponses)).toBe(true);
    expect(analysis?.fields[0]).toMatchObject({
      kind: "choice",
      options: expect.arrayContaining([expect.objectContaining({ isOther: true, percentage: 67 })]),
    });
  });

  it("never exposes the free texts", () => {
    const serialized = JSON.stringify(toPublicQuestionnaireAnalysis(otherRecord()));

    expect(serialized).not.toContain("Testo riservato");
    expect(serialized).not.toContain("Quattro");
  });

  it("counts the non-answers of a hidden field as missing", () => {
    const analysis = withFullAggregates(otherRecord());

    expect(analysis?.fields[2]).toMatchObject({ id: detail, responseCount: 1, missingCount: 3 });
  });

  it("adds no Altro option to fields that do not allow it", () => {
    const analysis = toPublicQuestionnaireAnalysis(repeatResponses(record(), 5));
    const choice = analysis?.fields[0];

    expect(
      choice?.kind === "choice" ? choice.options.map((option) => option.id).sort() : [],
    ).toEqual([ids.optionOne, ids.optionTwo].sort());
    expect(JSON.stringify(choice)).not.toContain("isOther");
  });
});

describe("public analysis privacy and correctness", () => {
  const extra = {
    field: "00000000-0000-4000-8000-000000000031",
    other: "00000000-0000-4000-8000-000000000032",
    dontKnow: "00000000-0000-4000-8000-000000000033",
  };

  function withFields(fields: unknown[], responses: Array<{ answers: unknown }>): TestRecord {
    const source = record();
    return {
      ...source,
      definition: {
        ...source.definition,
        steps: [{ id: "00000000-0000-4000-8000-000000000007", fields }],
      },
      responses,
    };
  }

  function parseField(field: unknown) {
    const definition = questionnaireDefinitionSchema.parse(withFields([field], []).definition);
    const [parsed] = definition.steps[0]!.fields;
    return parsed!;
  }

  function answers(fieldId: string, values: unknown[]) {
    return values.map((value) => ({ answers: { [fieldId]: value } }));
  }

  const threeOptions = {
    id: ids.choice,
    type: "singleChoice",
    label: "Tre opzioni",
    publicResults: true,
    resultsOrder: "definition",
    options: [
      { id: ids.optionOne, label: "Uno" },
      { id: ids.optionTwo, label: "Due" },
      { id: ids.optionThree, label: "Tre" },
    ],
  };

  it("suppresses fields with fewer than ten valid responses", () => {
    const nine = toPublicQuestionnaireAnalysis(
      withFields([threeOptions], answers(ids.choice, Array(9).fill(ids.optionOne))),
    );
    const ten = toPublicQuestionnaireAnalysis(
      withFields([threeOptions], answers(ids.choice, Array(10).fill(ids.optionOne))),
    );

    expect(QUESTIONNAIRE_PUBLIC_MIN_RESPONSES).toBe(10);
    expect(nine?.fields[0]).toEqual({
      id: ids.choice,
      label: "Tre opzioni",
      description: null,
      fieldType: "singleChoice",
      hasResponses: true,
      kind: "suppressed",
    });
    expect(ten?.fields[0]).toMatchObject({ kind: "choice" });
  });

  it("marks a suppressed field without answers as empty", () => {
    const analysis = toPublicQuestionnaireAnalysis(withFields([threeOptions], [{ answers: {} }]));

    expect(analysis?.fields[0]).toMatchObject({ kind: "suppressed", hasResponses: false });
  });

  it("rounds single-choice percentages to whole numbers summing to 100", () => {
    const analysis = toPublicQuestionnaireAnalysis(
      withFields(
        [threeOptions],
        answers(ids.choice, [
          ...Array(4).fill(ids.optionOne),
          ...Array(4).fill(ids.optionTwo),
          ...Array(3).fill(ids.optionThree),
        ]),
      ),
    );
    const field = analysis?.fields[0];
    const percentages = field?.kind === "choice" ? field.options.map((o) => o.percentage) : [];

    expect(percentages).toEqual([37, 36, 27]);
    expect(percentages.reduce((sum, value) => sum + value, 0)).toBe(100);
  });

  it("rounds each multiple-choice option independently", () => {
    const multiple = { ...threeOptions, id: ids.multiple, type: "multipleChoice" };
    const analysis = toPublicQuestionnaireAnalysis(
      withFields(
        [multiple],
        answers(ids.multiple, [
          ...Array(7).fill([ids.optionOne, ids.optionTwo]),
          ...Array(4).fill([ids.optionOne]),
        ]),
      ),
    );
    const field = analysis?.fields[0];

    expect(field?.kind === "choice" ? field.options.map((o) => o.percentage) : []).toEqual([
      100, 64, 0,
    ]);
  });

  it("uses all valid responses as the base for numbers with alternatives", () => {
    const integer = {
      id: extra.field,
      type: "integer",
      label: "Quante ore?",
      publicResults: true,
      alternatives: [{ id: extra.dontKnow, label: "Non so" }],
    };
    const responses = answers(extra.field, [
      1,
      2,
      3,
      4,
      5,
      6,
      7,
      8,
      extra.dontKnow,
      extra.dontKnow,
    ]);
    const internal = aggregateQuestionnaireAnalysisField(parseField(integer), responses);
    const publicField = toPublicQuestionnaireAnalysis(withFields([integer], responses))?.fields[0];

    expect(internal).toMatchObject({ kind: "number", responseCount: 10 });
    const internalTotal =
      internal?.kind === "number"
        ? [...internal.distribution, ...(internal.alternatives ?? [])].reduce(
            (sum, item) => sum + item.percentage,
            0,
          )
        : 0;
    expect(internalTotal).toBeCloseTo(100);
    expect(publicField?.kind).toBe("number");
    if (publicField?.kind !== "number") return;
    const publicTotal = [...publicField.distribution, ...(publicField.alternatives ?? [])].reduce(
      (sum, item) => sum + item.percentage,
      0,
    );
    expect(publicTotal).toBe(100);
    expect(publicField.alternatives).toEqual([
      { id: extra.dontKnow, label: "Non so", percentage: 20 },
    ]);
  });

  it("publishes histogram edges aligned to nice widths, not the exact extremes", () => {
    const integer = {
      id: extra.field,
      type: "integer",
      label: "Età",
      publicResults: true,
      integerVisualization: "histogram",
    };
    const responses = answers(extra.field, [23, 27, 31, 34, 38, 42, 45, 51, 58, 67]);
    const field = toPublicQuestionnaireAnalysis(withFields([integer], responses))?.fields[0];
    const bucketEdges =
      field?.kind === "number"
        ? field.distribution.flatMap((bucket) => [bucket.minimum, bucket.maximum])
        : [];

    expect(bucketEdges.every((edge) => edge % 10 === 0)).toBe(true);
    expect(bucketEdges).not.toContain(23);
    expect(bucketEdges).not.toContain(67);
  });

  it("computes the hour distribution for day-and-hour datetimes too", () => {
    const datetime = {
      id: extra.field,
      type: "datetime",
      label: "Quando?",
      publicResults: true,
      timeDetail: "dayHour",
    };
    const analysis = aggregateQuestionnaireAnalysisField(
      parseField(datetime),
      answers(extra.field, ["2025-03-09T23:30:00.000Z", "2025-03-10T10:00:00.000Z"]),
    );

    expect(analysis).toMatchObject({ kind: "date", timezone: "Europe/Rome" });
    if (analysis?.kind !== "date") return;
    expect(analysis.hourDistribution).toHaveLength(24);
    expect(analysis.hourDistribution?.[0]).toMatchObject({ hour: 0, count: 1 });
    expect(analysis.hourDistribution?.[11]).toMatchObject({ hour: 11, count: 1 });
    expect(analysis.distribution).toEqual([
      expect.objectContaining({ date: "2025-03-10", count: 2 }),
    ]);
  });

  it("keeps date-only fields without an hour distribution", () => {
    const date = { id: extra.field, type: "date", label: "Giorno", publicResults: true };
    const analysis = aggregateQuestionnaireAnalysisField(
      parseField(date),
      answers(extra.field, ["2025-03-09"]),
    );

    expect(analysis).not.toHaveProperty("hourDistribution");
    expect(analysis).toMatchObject({
      distribution: [expect.objectContaining({ date: "2025-03-09" })],
    });
  });

  it("counts an empty multiple-choice selection as missing", () => {
    const multiple = { ...threeOptions, id: ids.multiple, type: "multipleChoice" };
    const requiredMultiple = { ...multiple, required: true };
    const responses = answers(ids.multiple, [[], [ids.optionOne]]);

    expect(aggregateQuestionnaireAnalysisField(parseField(multiple), responses)).toMatchObject({
      responseCount: 1,
      missingCount: 1,
      options: expect.arrayContaining([
        expect.objectContaining({ id: ids.optionOne, count: 1, percentage: 100 }),
      ]),
    });
    expect(
      aggregateQuestionnaireAnalysisField(parseField(requiredMultiple), responses),
    ).toMatchObject({ responseCount: 1, missingCount: 1 });
  });

  it("keeps the CMS summary counts consistent with empty selections", () => {
    const multiple = { ...threeOptions, id: ids.multiple, type: "multipleChoice" };
    const definition = questionnaireDefinitionSchema.parse(withFields([multiple], []).definition);
    const [summary] = summarizeQuestionnaireFields(definition, [
      { id: ids.optionOne, submittedAt: new Date(), answers: { [ids.multiple]: [] } },
      { id: ids.optionTwo, submittedAt: new Date(), answers: { [ids.multiple]: [ids.optionOne] } },
    ]);

    expect(summary).toMatchObject({ answeredCount: 1, missingCount: 1, invalidCount: 0 });
  });
});

describe("toPublicQuestionnaireAnalysis: sections", () => {
  const sectionIds = {
    work: "00000000-0000-4000-8000-000000000031",
    private: "00000000-0000-4000-8000-000000000032",
    untitled: "00000000-0000-4000-8000-000000000033",
    grid: "00000000-0000-4000-8000-000000000034",
    rowOne: "00000000-0000-4000-8000-000000000035",
    rowTwo: "00000000-0000-4000-8000-000000000036",
    never: "00000000-0000-4000-8000-000000000037",
    often: "00000000-0000-4000-8000-000000000038",
  };

  function sectionedRecord() {
    const source = record();
    return {
      ...source,
      definition: {
        ...source.definition,
        steps: [
          {
            id: sectionIds.work,
            title: "Il tuo lavoro",
            description: "Come lavori oggi",
            fields: [
              source.definition.steps[0]!.fields[0]!,
              {
                id: sectionIds.grid,
                type: "grid" as const,
                label: "Quanto spesso",
                publicResults: true,
                rows: [
                  { id: sectionIds.rowOne, label: "Riga uno" },
                  { id: sectionIds.rowTwo, label: "Riga due" },
                ],
                columns: [
                  { id: sectionIds.never, label: "Mai" },
                  { id: sectionIds.often, label: "Spesso" },
                ],
              },
            ],
          },
          {
            id: sectionIds.private,
            title: "Solo testo",
            fields: [source.definition.steps[0]!.fields[1]!],
          },
          {
            id: sectionIds.untitled,
            fields: [source.definition.steps[0]!.fields[2]!],
          },
        ],
      },
    };
  }

  it("groups public fields by step, keeping grid rows in their step and dropping empty steps", () => {
    const analysis = toPublicQuestionnaireAnalysis(sectionedRecord());

    expect(analysis?.sections).toEqual([
      {
        id: sectionIds.work,
        title: "Il tuo lavoro",
        description: "Come lavori oggi",
        fieldIds: [ids.choice, sectionIds.rowOne, sectionIds.rowTwo],
      },
      { id: sectionIds.untitled, title: null, description: null, fieldIds: [ids.scale] },
    ]);
    expect(analysis?.fields.map((field) => field.id)).toEqual([
      ids.choice,
      sectionIds.rowOne,
      sectionIds.rowTwo,
      ids.scale,
    ]);
  });

  it("keeps suppressed fields inside their section", () => {
    const analysis = toPublicQuestionnaireAnalysis(sectionedRecord());

    expect(analysis?.fields.every((field) => field.kind === "suppressed")).toBe(true);
    expect(analysis?.sections[0]?.fieldIds).toContain(ids.choice);
  });
});
