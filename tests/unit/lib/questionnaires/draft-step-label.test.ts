import { formatDraftStepLabel } from "@/lib/questionnaires/draft-step-label";

describe("formatDraftStepLabel", () => {
  const definition = { steps: [{ title: "Lavoro" }, {}] };

  it("labels steps with their position and title, and the review separately", () => {
    expect(formatDraftStepLabel(definition, 0)).toBe("1. Lavoro");
    expect(formatDraftStepLabel(definition, 1)).toBe("Sezione 2");
    expect(formatDraftStepLabel(definition, 2)).toBe("Riepilogo prima dell'invio");
  });
});
