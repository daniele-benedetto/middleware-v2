vi.mock("@/lib/server/modules/questionnaires/repository", () => ({
  questionnairesRepository: {},
  questionnaireResponsesRepository: {},
}));
vi.mock("@/lib/server/modules/questionnaires/repository/drafts", () => ({
  questionnaireDraftsRepository: {},
}));

import { createQuestionnaireDraftsService } from "@/lib/server/modules/questionnaires/service/drafts";
import {
  draftIds as ids,
  draftsDefinition,
} from "@/tests/unit/lib/server/modules/questionnaires/drafts-fixture";

function setup({
  status = "PUBLISHED",
  hasResponse = false,
  exists = true,
}: { status?: string; hasResponse?: boolean; exists?: boolean } = {}) {
  const repositories = {
    getQuestionnaire: vi.fn(async () =>
      exists ? { id: ids.questionnaire, status, definition: draftsDefinition() } : null,
    ),
    hasResponse: vi.fn(async () => hasResponse),
    upsertProgress: vi.fn(async (_input: object) => true),
  };
  return { repositories, service: createQuestionnaireDraftsService(repositories) };
}

const baseInput = {
  questionnaireId: ids.questionnaire,
  anonymousTokenHash: "hash",
  answers: {},
  stepIndex: 0,
  restart: false,
};

describe("questionnaire drafts service", () => {
  it("saves sanitized answers with server-computed progress", async () => {
    const { repositories, service } = setup();

    await expect(
      service.saveProgress({
        ...baseInput,
        answers: { [ids.works]: true, [ids.role]: ids.roleEducator, unknown: "x" },
        stepIndex: 1,
      }),
    ).resolves.toEqual({ saved: true });

    expect(repositories.upsertProgress).toHaveBeenCalledWith({
      questionnaireId: ids.questionnaire,
      anonymousTokenHash: "hash",
      answers: { [ids.works]: true, [ids.role]: ids.roleEducator },
      answeredCount: 2,
      totalCount: 8,
      stepIndex: 1,
      restart: false,
    });
  });

  it("clamps the step index to the review position and forwards restarts", async () => {
    const { repositories, service } = setup();

    await service.saveProgress({ ...baseInput, stepIndex: 999, restart: true });

    expect(repositories.upsertProgress).toHaveBeenCalledWith(
      expect.objectContaining({ stepIndex: 2, restart: true, answers: {} }),
    );
  });

  it.each([
    ["draft", { status: "DRAFT" }],
    ["closed", { status: "CLOSED" }],
    ["missing", { exists: false }],
    ["already answered", { hasResponse: true }],
  ])("does not save when the questionnaire is %s", async (_label, options) => {
    const { repositories, service } = setup(options);

    await expect(service.saveProgress(baseInput)).resolves.toEqual({ saved: false });
    expect(repositories.upsertProgress).not.toHaveBeenCalled();
  });

  it("does not save answers that stay too large after sanitizing", async () => {
    const { repositories, service } = setup();
    const definition = draftsDefinition();
    const story = definition.steps[1].fields[0];
    if (story.type !== "textarea") throw new Error("fixture changed");
    story.maxLength = 40_000;
    repositories.getQuestionnaire.mockResolvedValue({
      id: ids.questionnaire,
      status: "PUBLISHED",
      definition,
    });

    await expect(
      service.saveProgress({ ...baseInput, answers: { [ids.story]: "x".repeat(40_000) } }),
    ).resolves.toEqual({ saved: false });
    expect(repositories.upsertProgress).not.toHaveBeenCalled();
  });

  it("reports when the database refused the write", async () => {
    const { repositories, service } = setup();
    repositories.upsertProgress.mockResolvedValue(false);

    await expect(service.saveProgress(baseInput)).resolves.toEqual({ saved: false });
  });

  it("never touches the questionnaire structure lock", async () => {
    const { repositories, service } = setup();

    await service.saveProgress({ ...baseInput, answers: { [ids.works]: true } });

    expect(Object.keys(repositories)).toEqual([
      "getQuestionnaire",
      "hasResponse",
      "upsertProgress",
    ]);
    expect(repositories.upsertProgress.mock.calls[0]?.[0]).not.toHaveProperty("firstResponseAt");
  });
});
