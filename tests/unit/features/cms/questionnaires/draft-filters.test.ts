import {
  DEFAULT_DRAFTS_FILTER,
  describeDraftsFilter,
  getDraftMinStepOptions,
  isDraftsFilterActive,
  parseDraftActivity,
} from "@/features/cms/questionnaires/utils/draft-filters";

describe("draft filter helpers", () => {
  const definition = { steps: [{ title: "Lavoro" }, { title: "Salario" }] };

  it("parses activity values and falls back to all", () => {
    expect(parseDraftActivity("idle7d")).toBe("idle7d");
    expect(parseDraftActivity("nope")).toBe("all");
  });

  it("offers every section after the first plus the review as minimum", () => {
    expect(getDraftMinStepOptions(definition)).toEqual([
      { value: "0", label: "Qualsiasi sezione" },
      { value: "1", label: "2. Salario" },
      { value: "2", label: "Riepilogo prima dell'invio" },
    ]);
  });

  it("describes only the active filters", () => {
    expect(isDraftsFilterActive(DEFAULT_DRAFTS_FILTER)).toBe(false);
    expect(describeDraftsFilter(DEFAULT_DRAFTS_FILTER, definition)).toBe("");
    expect(
      describeDraftsFilter({ activity: "idle7d", minStepIndex: 1, answeredOnly: true }, definition),
    ).toBe(
      "ultima attività più di 7 giorni fa, arrivate almeno a «2. Salario», con almeno una risposta",
    );
  });
});
