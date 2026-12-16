vi.mock("@/lib/server/modules/questionnaires/repository", () => ({
  cmsQuestionnairesRepository: {},
}));
vi.mock("@/lib/server/modules/questionnaires/repository/drafts", () => ({
  questionnaireDraftsRepository: {},
}));

import {
  questionnaireDraftDetailDtoSchema,
  questionnaireDraftsCsvDtoSchema,
  questionnaireDraftsDeleteDtoSchema,
  questionnaireDraftsListDtoSchema,
  questionnaireDraftsOverviewDtoSchema,
} from "@/lib/server/modules/questionnaires/dto/drafts";
import {
  createCmsQuestionnaireDraftsService,
  summarizeQuestionnaireDraftSteps,
} from "@/lib/server/modules/questionnaires/service/cms-drafts";
import {
  draftIds as ids,
  draftsDefinition,
} from "@/tests/unit/lib/server/modules/questionnaires/drafts-fixture";

const draftId = "00000000-0000-4000-8000-0000000000aa";
const now = new Date("2026-12-16T12:00:00.000Z");
const unfiltered = { activity: "all", minStepIndex: 0, answeredOnly: false } as const;
const filtered = { activity: "idle7d", minStepIndex: 1, answeredOnly: true } as const;

function record(overrides: Partial<{ furthestStepIndex: number; answers: unknown }> = {}) {
  return {
    id: draftId,
    questionnaireId: ids.questionnaire,
    answers: { [ids.works]: true },
    answeredCount: 1,
    totalCount: 8,
    currentStepIndex: 0,
    furthestStepIndex: 1,
    startedAt: new Date("2026-12-01T10:00:00.000Z"),
    lastSeenAt: new Date("2026-12-02T10:00:00.000Z"),
    ...overrides,
  };
}

function setup() {
  const repositories = {
    getQuestionnaire: vi.fn(async (_id: string) => ({
      id: ids.questionnaire,
      slug: "Lavoro Sociale",
      definition: draftsDefinition() as unknown,
      _count: { responses: 6 },
    })),
    list: vi.fn(async () => [record()]),
    listAll: vi.fn(async () => [record()]),
    count: vi.fn(async () => 1),
    countByFurthestStep: vi.fn(async () => [
      { furthestStepIndex: 0, count: 3 },
      { furthestStepIndex: 2, count: 1 },
      { furthestStepIndex: 7, count: 1 },
    ]),
    getById: vi.fn(async () => record() as ReturnType<typeof record> | null),
    delete: vi.fn(async () => 1),
    deleteMany: vi.fn(async () => 4),
  };
  return {
    repositories,
    service: createCmsQuestionnaireDraftsService(repositories, () => now),
  };
}

describe("cms questionnaire drafts service", () => {
  it("summarizes where people stopped, clamping unknown steps to the review", () => {
    expect(
      summarizeQuestionnaireDraftSteps(draftsDefinition(), [
        { furthestStepIndex: 0, count: 3 },
        { furthestStepIndex: 2, count: 1 },
        { furthestStepIndex: 9, count: 1 },
      ]),
    ).toEqual([
      { stepIndex: 0, title: "Lavoro", isReview: false, stoppedCount: 3, reachedCount: 5 },
      { stepIndex: 1, title: "", isReview: false, stoppedCount: 0, reachedCount: 2 },
      { stepIndex: 2, title: "", isReview: true, stoppedCount: 2, reachedCount: 2 },
    ]);
  });

  it("returns an unfiltered overview without counting twice", async () => {
    const { repositories, service } = setup();
    const overview = await service.getOverview(ids.questionnaire, unfiltered);

    expect(questionnaireDraftsOverviewDtoSchema.parse(overview)).toMatchObject({
      filtered: false,
      draftCount: 5,
      totalDraftCount: 5,
      responseCount: 6,
    });
    expect(repositories.countByFurthestStep).toHaveBeenCalledWith({
      questionnaireId: ids.questionnaire,
      filter: unfiltered,
      now,
    });
    expect(repositories.count).not.toHaveBeenCalled();
  });

  it("returns a filtered overview with the unfiltered total alongside", async () => {
    const { repositories, service } = setup();
    repositories.count.mockResolvedValue(12);
    const overview = await service.getOverview(ids.questionnaire, filtered);

    expect(questionnaireDraftsOverviewDtoSchema.parse(overview)).toMatchObject({
      filtered: true,
      draftCount: 5,
      totalDraftCount: 12,
      responseCount: 6,
    });
    expect(repositories.countByFurthestStep).toHaveBeenCalledWith({
      questionnaireId: ids.questionnaire,
      filter: filtered,
      now,
    });
    expect(repositories.count).toHaveBeenCalledWith({
      questionnaireId: ids.questionnaire,
      filter: unfiltered,
      now,
    });
  });

  it("lists drafts as DTO items with the filter applied to list and count", async () => {
    const { repositories, service } = setup();
    const result = await service.list(ids.questionnaire, filtered, { page: 1, pageSize: 20 });
    const scope = { questionnaireId: ids.questionnaire, filter: filtered, now };

    expect(repositories.list).toHaveBeenCalledWith(scope, { page: 1, pageSize: 20 });
    expect(repositories.count).toHaveBeenCalledWith(scope);

    expect(result.total).toBe(1);
    expect(questionnaireDraftsListDtoSchema.parse(result.items)).toEqual([
      {
        id: draftId,
        answeredCount: 1,
        totalCount: 8,
        currentStepIndex: 0,
        furthestStepIndex: 1,
        startedAt: "2026-12-01T10:00:00.000Z",
        lastSeenAt: "2026-12-02T10:00:00.000Z",
      },
    ]);
  });

  it("returns the detail with the current definition and tolerates malformed answers", async () => {
    const { repositories, service } = setup();
    repositories.getById.mockResolvedValue(record({ answers: ["broken"] }));

    const detail = questionnaireDraftDetailDtoSchema.parse(
      await service.getById(draftId, ids.questionnaire),
    );

    expect(detail.answers).toEqual({});
    expect(detail.definition.steps).toHaveLength(2);
  });

  it("raises not found for missing drafts and questionnaires", async () => {
    const { repositories, service } = setup();
    repositories.getById.mockResolvedValue(null);
    await expect(service.getById(draftId, ids.questionnaire)).rejects.toMatchObject({
      status: 404,
    });

    repositories.delete.mockResolvedValue(0);
    await expect(service.delete(draftId, ids.questionnaire)).rejects.toMatchObject({
      status: 404,
    });

    repositories.getQuestionnaire.mockResolvedValue(
      null as unknown as Awaited<ReturnType<typeof repositories.getQuestionnaire>>,
    );
    await expect(service.deleteMany(ids.questionnaire, unfiltered)).rejects.toMatchObject({
      status: 404,
    });
    expect(repositories.deleteMany).not.toHaveBeenCalled();
    await expect(service.exportCsv(ids.questionnaire, unfiltered)).rejects.toMatchObject({
      status: 404,
    });
    expect(repositories.listAll).not.toHaveBeenCalled();
  });

  it("hard deletes one draft or the drafts matching the filter", async () => {
    const { repositories, service } = setup();

    expect(
      questionnaireDraftsDeleteDtoSchema.parse(await service.delete(draftId, ids.questionnaire)),
    ).toEqual({ deletedCount: 1 });
    expect(repositories.delete).toHaveBeenCalledWith(draftId, ids.questionnaire);

    expect(await service.deleteMany(ids.questionnaire, filtered)).toEqual({ deletedCount: 4 });
    expect(repositories.deleteMany).toHaveBeenCalledWith({
      questionnaireId: ids.questionnaire,
      filter: filtered,
      now,
    });
  });

  it("exports the filtered drafts as CSV with a normalized filename", async () => {
    const { repositories, service } = setup();
    repositories.listAll.mockResolvedValue([record({ answers: ["broken"] }), record()]);

    const result = questionnaireDraftsCsvDtoSchema.parse(
      await service.exportCsv(ids.questionnaire, filtered),
    );

    expect(repositories.listAll).toHaveBeenCalledWith({
      questionnaireId: ids.questionnaire,
      filter: filtered,
      now,
    });
    expect(result.filename).toBe("questionnaire-lavoro-sociale-in-progress.csv");
    const lines = result.content.split("\r\n");
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain('"Sezione 2"');
    expect(lines[2]).toContain('"true"');
  });
});
