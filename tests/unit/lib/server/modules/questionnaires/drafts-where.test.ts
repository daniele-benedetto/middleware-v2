import {
  buildQuestionnaireDraftsWhere,
  isQuestionnaireDraftsFilterActive,
} from "@/lib/server/modules/questionnaires/repository/drafts-where";

const questionnaireId = "00000000-0000-4000-8000-000000000001";
const now = new Date("2026-12-16T12:00:00.000Z");
const base = { activity: "all", minStepIndex: 0, answeredOnly: false } as const;

describe("buildQuestionnaireDraftsWhere", () => {
  it("scopes to the questionnaire only when no filter is set", () => {
    expect(buildQuestionnaireDraftsWhere(questionnaireId, base, now)).toEqual({ questionnaireId });
    expect(isQuestionnaireDraftsFilterActive(base)).toBe(false);
  });

  it("keeps drafts active in the last 24 hours", () => {
    expect(
      buildQuestionnaireDraftsWhere(questionnaireId, { ...base, activity: "active24h" }, now),
    ).toEqual({ questionnaireId, lastSeenAt: { gte: new Date("2026-12-15T12:00:00.000Z") } });
  });

  it.each([
    ["idle1d", "2026-12-15T12:00:00.000Z"],
    ["idle7d", "2026-12-09T12:00:00.000Z"],
    ["idle30d", "2026-11-16T12:00:00.000Z"],
  ] as const)("keeps drafts idle for %s", (activity, before) => {
    expect(buildQuestionnaireDraftsWhere(questionnaireId, { ...base, activity }, now)).toEqual({
      questionnaireId,
      lastSeenAt: { lt: new Date(before) },
    });
  });

  it("combines furthest section and answered filters", () => {
    const filter = { activity: "idle7d", minStepIndex: 2, answeredOnly: true } as const;

    expect(buildQuestionnaireDraftsWhere(questionnaireId, filter, now)).toEqual({
      questionnaireId,
      lastSeenAt: { lt: new Date("2026-12-09T12:00:00.000Z") },
      furthestStepIndex: { gte: 2 },
      answeredCount: { gt: 0 },
    });
    expect(isQuestionnaireDraftsFilterActive(filter)).toBe(true);
    expect(isQuestionnaireDraftsFilterActive({ ...base, answeredOnly: true })).toBe(true);
    expect(isQuestionnaireDraftsFilterActive({ ...base, minStepIndex: 1 })).toBe(true);
  });
});
