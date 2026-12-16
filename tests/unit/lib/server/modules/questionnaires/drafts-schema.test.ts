import { questionnaireDraftsFilterInputSchema } from "@/lib/server/modules/questionnaires/schema/drafts";

const questionnaireId = "00000000-0000-4000-8000-000000000001";

describe("questionnaireDraftsFilterInputSchema", () => {
  it("defaults to no filter", () => {
    expect(questionnaireDraftsFilterInputSchema.parse({ questionnaireId })).toEqual({
      questionnaireId,
      filter: { activity: "all", minStepIndex: 0, answeredOnly: false },
    });
    expect(questionnaireDraftsFilterInputSchema.parse({ questionnaireId, filter: {} })).toEqual({
      questionnaireId,
      filter: { activity: "all", minStepIndex: 0, answeredOnly: false },
    });
  });

  it("accepts a full filter", () => {
    const filter = { activity: "idle30d", minStepIndex: 3, answeredOnly: true };
    expect(questionnaireDraftsFilterInputSchema.parse({ questionnaireId, filter }).filter).toEqual(
      filter,
    );
  });

  it.each([
    { activity: "idle2d" },
    { minStepIndex: -1 },
    { minStepIndex: 1.5 },
    { minStepIndex: 1001 },
    { answeredOnly: "yes" },
  ])("rejects invalid filter %o", (filter) => {
    expect(
      questionnaireDraftsFilterInputSchema.safeParse({ questionnaireId, filter }).success,
    ).toBe(false);
  });

  it("requires a questionnaire uuid", () => {
    expect(questionnaireDraftsFilterInputSchema.safeParse({ questionnaireId: "x" }).success).toBe(
      false,
    );
  });
});
