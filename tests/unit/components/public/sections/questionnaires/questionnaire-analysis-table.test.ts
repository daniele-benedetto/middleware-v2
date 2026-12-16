import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { formatAnalysisWeekRange } from "@/components/public/sections/questionnaires/analysis-date-format";
import { AnalysisFieldFigures } from "@/components/public/sections/questionnaires/analysis-field-figures";
import {
  formatAnalysisBucket,
  formatAnalysisNumber,
  formatAnalysisPercentage,
  formatAnalysisRange,
} from "@/components/public/sections/questionnaires/analysis-number-format";
import { AnalysisTable } from "@/components/public/sections/questionnaires/analysis-table";

import type {
  AnalysisField,
  AnalysisTableField,
} from "@/components/public/sections/questionnaires/analysis-field";

const publicChoiceField = {
  id: "00000000-0000-4000-8000-000000000001",
  label: "Quale opzione?",
  description: null,
  fieldType: "singleChoice",
  hasResponses: true,
  kind: "choice",
  multiple: false,
  options: [
    { id: "00000000-0000-4000-8000-000000000002", label: "Prima", percentage: 67, rank: 1 },
    { id: "00000000-0000-4000-8000-000000000003", label: "Seconda", percentage: 33, rank: 2 },
  ],
} satisfies AnalysisField;

const publicBooleanField = {
  id: "00000000-0000-4000-8000-000000000004",
  label: "Sei d'accordo?",
  description: null,
  fieldType: "boolean",
  hasResponses: true,
  kind: "boolean",
  trueLabel: "Sì",
  falseLabel: "No",
  truePercentage: 60,
  falsePercentage: 40,
} satisfies AnalysisField;

const publicNumericField = {
  id: "00000000-0000-4000-8000-000000000005",
  label: "Quanti anni?",
  description: null,
  fieldType: "decimal",
  hasResponses: true,
  kind: "number",
  numericType: "decimal",
  average: 40,
  median: 38,
  q1: 30,
  q3: 45,
  discrete: false,
  distribution: [
    { minimum: 20, maximum: 25, percentage: 20 },
    { minimum: 35, maximum: 40, percentage: 80 },
  ],
} satisfies AnalysisField;

const cmsChoiceField = {
  ...publicChoiceField,
  responseCount: 3,
  missingCount: 1,
  options: [
    { ...publicChoiceField.options[0], percentage: 66.67, count: 2 },
    { ...publicChoiceField.options[1], percentage: 33.33, count: 1 },
  ],
} satisfies AnalysisTableField;

const suppressedField = {
  id: "00000000-0000-4000-8000-000000000006",
  label: "Poche risposte",
  description: null,
  fieldType: "singleChoice",
  hasResponses: true,
  kind: "suppressed",
} satisfies AnalysisField;

const cmsNumberWithAlternatives = {
  id: "00000000-0000-4000-8000-000000000007",
  label: "Quante ore?",
  description: null,
  fieldType: "integer",
  hasResponses: true,
  kind: "number",
  numericType: "integer",
  integerVisualization: "discrete",
  average: 1.5,
  median: 1.5,
  discrete: true,
  responseCount: 4,
  missingCount: 0,
  minimum: 1,
  maximum: 2,
  q1: 1,
  q3: 2,
  iqr: 1,
  distribution: [
    { minimum: 1, maximum: 1, count: 1, percentage: 25 },
    { minimum: 2, maximum: 2, count: 1, percentage: 25 },
  ],
  alternatives: [
    { id: "00000000-0000-4000-8000-000000000008", label: "Non so", count: 2, percentage: 50 },
  ],
} satisfies AnalysisTableField;

const publicDayHourField = {
  id: "00000000-0000-4000-8000-000000000009",
  label: "Quando?",
  description: null,
  fieldType: "datetime",
  hasResponses: true,
  kind: "date",
  temporalType: "datetime",
  temporalMeaning: "distribution",
  timeDetail: "dayHour",
  bucketUnit: "day",
  distribution: [{ date: "2026-03-10", start: "2026-03-10", end: "2026-03-11", percentage: 100 }],
  hourDistribution: [
    { hour: 9, percentage: 40 },
    { hour: 18, percentage: 60 },
  ],
} satisfies AnalysisField;

function render(field: AnalysisTableField) {
  return renderToStaticMarkup(createElement(AnalysisTable, { field }));
}

describe("questionnaire analysis table", () => {
  it("shows only percentages for public results, never counts", () => {
    const html = render(publicChoiceField);

    expect(html).toContain("<table");
    expect(html).toContain("Tabella dei risultati: Quale opzione?");
    expect(html).toContain("67%");
    expect(html).not.toContain("Conteggio");
    expect(html).not.toContain("Risposte valide");
  });

  it("draws a full-width bar under each answer and highlights only the leading one", () => {
    const html = render(publicChoiceField);

    expect(html.match(/aria-hidden="true"/g)).toHaveLength(2);
    expect(html).toContain("width:67%");
    expect(html.match(/bg-accent/g)).toHaveLength(1);
  });

  it("shows counts and valid responses when the CMS passes them", () => {
    const html = render(cmsChoiceField);

    expect(html).toContain("Conteggio");
    expect(html).toContain("Risposte valide");
    expect(html).toContain(">2<");
    expect(html).toContain("66,7%");
  });

  it("shows a short notice instead of data for suppressed fields", () => {
    const html = render(suppressedField);

    expect(html).toContain("Troppe poche risposte per mostrare il dato.");
    expect(html).not.toContain("<table");
    expect(html).not.toContain("%");
  });

  it("shows numeric values and alternatives in one table on the same base", () => {
    const html = render(cmsNumberWithAlternatives);

    expect(html.match(/<table/g)).toHaveLength(1);
    expect(html).toContain("Non so");
    expect(html).toContain("50%");
    expect(html).toMatch(/Risposte valide<\/th><td[^>]*>4</);
  });

  it("shows both the period and the hour tables for day-and-hour fields", () => {
    const html = render(publicDayHourField);

    expect(html.match(/<table/g)).toHaveLength(2);
    expect(html).toContain("10 mar 2026");
    expect(html).toContain("18:00");
  });

  it("renders both boolean answers with their percentages", () => {
    const html = render(publicBooleanField);

    expect(html).toContain("Sì");
    expect(html).toContain("60%");
    expect(html).toContain("40%");
  });

  it("labels numeric distributions as intervals", () => {
    const html = render(publicNumericField);

    expect(html).toContain("Intervallo");
    expect(html).toContain("da 20 a meno di 25");
  });

  it("labels integer histogram buckets with their included values", () => {
    const integerScale = { discrete: false, numericType: "integer" } as const;

    expect(formatAnalysisBucket({ minimum: 10, maximum: 20 }, integerScale)).toBe("10–19");
    expect(formatAnalysisBucket({ minimum: 7, maximum: 8 }, integerScale)).toBe("7");
    expect(
      formatAnalysisBucket(
        { minimum: 0.5, maximum: 1 },
        { discrete: false, numericType: "decimal" },
      ),
    ).toBe("da 0,5 a meno di 1");
    expect(
      formatAnalysisBucket({ minimum: 3, maximum: 3 }, { discrete: true, numericType: "scale" }),
    ).toBe("3");
  });

  it("renders an empty state instead of a table without responses", () => {
    const html = render({ ...publicChoiceField, hasResponses: false });

    expect(html).toContain("Nessun dato aggregato disponibile.");
    expect(html).not.toContain("<table");
  });

  it("formats numbers, percentages and ranges in Italian", () => {
    expect(formatAnalysisNumber(1234.5)).toBe("1234,5");
    expect(formatAnalysisPercentage(33.333)).toBe("33,3%");
    expect(formatAnalysisRange(2, 2)).toBe("2");
    expect(formatAnalysisRange(1, 3)).toBe("1–3");
  });

  it("labels week buckets as a day range", () => {
    expect(formatAnalysisWeekRange(new Date("2025-03-03T00:00:00.000Z"))).toBe("3–9 mar 2025");
    expect(formatAnalysisWeekRange(new Date("2025-02-24T00:00:00.000Z"))).toBe(
      "24 feb – 2 mar 2025",
    );
    expect(formatAnalysisWeekRange(new Date("2025-12-29T00:00:00.000Z"))).toBe(
      "29 dic 2025 – 4 gen 2026",
    );
    const html = render({
      ...publicDayHourField,
      timeDetail: "none",
      bucketUnit: "week",
      distribution: [
        { date: "2025-03-03", start: "2025-03-03", end: "2025-03-10", percentage: 100 },
      ],
    });
    expect(html).toContain("3–9 mar 2025");
  });

  it("notes conditional options and hides a percentage on a too small base", () => {
    const html = render({
      ...publicChoiceField,
      multiple: true,
      options: [
        { ...publicChoiceField.options[0], conditional: true },
        { ...publicChoiceField.options[1], percentage: null, conditional: true },
      ],
    });

    expect(html).toContain("su chi poteva sceglierla");
    expect(html).toContain("troppo poche persone potevano sceglierla");
    expect(html).toContain("Dato non mostrato");
    expect(html).toContain("—");
    expect(html.match(/width:/g)).toHaveLength(1);
  });

  it("draws a scale as one stacked bar with anchors and keeps the table", () => {
    const html = render({
      ...publicNumericField,
      fieldType: "scale",
      numericType: "scale",
      discrete: true,
      minLabel: "Per niente",
      maxLabel: "Moltissimo",
      distribution: [1, 2, 3, 4, 5].map((value) => ({
        minimum: value,
        maximum: value,
        percentage: value === 4 ? 60 : 10,
      })),
    });

    expect(html.match(/data-analysis-chart="stacked"/g)).toHaveLength(1);
    expect(html).toContain("Per niente");
    expect(html).toContain("Moltissimo");
    expect(html.match(/<table/g)).toHaveLength(1);
    expect(html.indexOf("Per niente")).toBeLessThan(html.indexOf("Moltissimo"));
  });

  it("draws event dates and hours as column charts above the tables", () => {
    const html = render({ ...publicDayHourField, temporalMeaning: "event" });

    expect(html.match(/data-analysis-chart="columns"/g)).toHaveLength(2);
    expect(html.match(/<table/g)).toHaveLength(2);
  });

  it("renders a grid once with a shared legend, one bar per row and a matrix table", () => {
    const html = render({
      id: "00000000-0000-4000-8000-000000000010",
      label: "Quanto spesso",
      description: null,
      fieldType: "grid",
      hasResponses: true,
      kind: "grid",
      columns: [
        { id: "00000000-0000-4000-8000-000000000011", label: "Mai" },
        { id: "00000000-0000-4000-8000-000000000012", label: "Spesso" },
      ],
      rows: [
        { id: "00000000-0000-4000-8000-000000000013", label: "Tensioni", percentages: [30, 70] },
        { id: "00000000-0000-4000-8000-000000000014", label: "Emozioni", percentages: null },
      ],
    });

    expect(html.match(/data-analysis-chart="stacked"/g)).toHaveLength(1);
    expect(html.match(/<table/g)).toHaveLength(1);
    expect(html).toContain("Tabella dei risultati per voce: Quanto spesso");
    expect(html).toMatch(/<th scope="col"[^>]*>Mai<\/th>/);
    expect(html).toContain("70%");
    expect(html).toContain("Troppe poche risposte per questa voce.");
  });

  it("shows the median and the middle half of numeric answers", () => {
    const html = renderToStaticMarkup(
      createElement(AnalysisFieldFigures, { field: publicNumericField }),
    );

    expect(html).toContain("Mediana");
    expect(html).toContain("38");
    expect(html).toContain("Metà delle risposte tra 30 e 45");
  });

  it("shows only the median for scales", () => {
    const html = renderToStaticMarkup(
      createElement(AnalysisFieldFigures, {
        field: { ...publicNumericField, numericType: "scale", median: 4 },
      }),
    );

    expect(html).toContain("Mediana");
    expect(html).not.toContain("Metà delle risposte");
  });
});
