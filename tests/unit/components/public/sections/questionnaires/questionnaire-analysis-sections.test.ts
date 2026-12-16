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
});
