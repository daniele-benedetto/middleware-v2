import { buildAnalysisSections } from "@/components/public/sections/questionnaires/analysis-sections";

import type { AnalysisField } from "@/components/public/sections/questionnaires/analysis-field";

function suppressedField(id: string, label: string): AnalysisField {
  return {
    id,
    label,
    description: null,
    fieldType: "singleChoice",
    hasResponses: true,
    kind: "suppressed",
  };
}

const first = suppressedField("00000000-0000-4000-8000-000000000001", "Prima");
const second = suppressedField("00000000-0000-4000-8000-000000000002", "Seconda");
const third = suppressedField("00000000-0000-4000-8000-000000000003", "Terza");

describe("buildAnalysisSections", () => {
  it("resolves fields per section with global question indexes and fallback titles", () => {
    const sections = buildAnalysisSections({
      fields: [first, second, third],
      sections: [
        {
          id: "00000000-0000-4000-8000-000000000010",
          title: "Il tuo lavoro",
          description: "Descrizione",
          fieldIds: [first.id, second.id],
        },
        {
          id: "00000000-0000-4000-8000-000000000011",
          title: null,
          description: null,
          fieldIds: [third.id],
        },
      ],
    });

    expect(sections).toEqual([
      {
        id: "00000000-0000-4000-8000-000000000010",
        index: 0,
        title: "Il tuo lavoro",
        description: "Descrizione",
        questions: [
          { index: 0, field: first },
          { index: 1, field: second },
        ],
      },
      {
        id: "00000000-0000-4000-8000-000000000011",
        index: 1,
        title: "Sezione 2",
        description: null,
        questions: [{ index: 2, field: third }],
      },
    ]);
  });

  it("skips sections whose fields are unknown and renumbers the rest", () => {
    const sections = buildAnalysisSections({
      fields: [first],
      sections: [
        {
          id: "00000000-0000-4000-8000-000000000010",
          title: null,
          description: null,
          fieldIds: ["00000000-0000-4000-8000-000000000099"],
        },
        {
          id: "00000000-0000-4000-8000-000000000011",
          title: null,
          description: null,
          fieldIds: [first.id],
        },
      ],
    });

    expect(sections.map((section) => [section.index, section.title])).toEqual([[0, "Sezione 1"]]);
  });

  it("keeps a grid as a single question in its section", () => {
    const grid: AnalysisField = {
      id: "00000000-0000-4000-8000-000000000020",
      label: "Quanto spesso",
      description: null,
      fieldType: "grid",
      hasResponses: true,
      kind: "grid",
      columns: [{ id: "00000000-0000-4000-8000-000000000021", label: "Mai" }],
      rows: [{ id: "00000000-0000-4000-8000-000000000022", label: "Riga", percentages: [100] }],
    };
    const sections = buildAnalysisSections({
      fields: [first, grid],
      sections: [
        {
          id: "00000000-0000-4000-8000-000000000010",
          title: "Lavoro",
          description: null,
          fieldIds: [first.id, grid.id],
        },
      ],
    });

    expect(sections[0]?.questions.map((question) => question.field.id)).toEqual([
      first.id,
      grid.id,
    ]);
  });
});
