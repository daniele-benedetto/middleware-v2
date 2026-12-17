const publicIssuesRepositoryMock = vi.hoisted(() => ({
  listPublished: vi.fn(),
  countPublished: vi.fn(),
  getCurrent: vi.fn(),
  getBySlug: vi.fn(),
  getPreviewById: vi.fn(),
}));

const publicCoursesServiceMock = vi.hoisted(() => ({ getByIds: vi.fn().mockResolvedValue([]) }));
const publicMapsServiceMock = vi.hoisted(() => ({
  getTeasersByIds: vi.fn().mockResolvedValue([]),
}));
const publicQuestionnairesServiceMock = vi.hoisted(() => ({
  getOpenInvitesByIds: vi.fn().mockResolvedValue([]),
}));

const publicQuestionnaireReportsServiceMock = vi.hoisted(() => ({
  getPublishedTeasersByQuestionnaireIds: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/lib/server/modules/questionnaire-reports/service/public", () => ({
  publicQuestionnaireReportsService: publicQuestionnaireReportsServiceMock,
}));

vi.mock("@/lib/server/modules/issues/repository/public", () => ({
  publicIssuesRepository: publicIssuesRepositoryMock,
}));

vi.mock("@/lib/server/modules/courses/service/public", () => ({
  publicCoursesService: publicCoursesServiceMock,
}));

vi.mock("@/lib/server/modules/maps/service/public", () => ({
  publicMapsService: publicMapsServiceMock,
}));

vi.mock("@/lib/server/modules/questionnaires/service/public", () => ({
  publicQuestionnairesService: publicQuestionnairesServiceMock,
}));

import { publicIssuesService } from "@/lib/server/modules/issues/service/public";

function createIssueRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: crypto.randomUUID(),
    title: "Issue",
    titleStyled: null,
    slug: "issue",
    description: null,
    homeBlocks: null,
    publishedAt: new Date("2026-01-01T00:00:00.000Z"),
    _count: { articles: 1 },
    ...overrides,
  };
}

function createArticleRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: crypto.randomUUID(),
    slug: "article",
    title: "Article",
    titleStyled: null,
    excerpt: "Excerpt",
    imageUrl: null,
    imageAlt: null,
    audioUrl: null,
    contentRich: {
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text: "Short text" }] }],
    },
    publishedAt: new Date("2026-01-01T00:00:00.000Z"),
    category: null,
    author: null,
    ...overrides,
  };
}

describe("publicIssuesService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("lists published items without running a total count", async () => {
    publicIssuesRepositoryMock.listPublished.mockResolvedValue([createIssueRecord()]);

    const result = await publicIssuesService.listPublishedItems({ page: 1, pageSize: 10 });

    expect(result).toHaveLength(1);
    expect(publicIssuesRepositoryMock.listPublished).toHaveBeenCalledWith({
      page: 1,
      pageSize: 10,
    });
    expect(publicIssuesRepositoryMock.countPublished).not.toHaveBeenCalled();
  });

  it("maps public issue detail article metadata", async () => {
    publicIssuesRepositoryMock.getCurrent.mockResolvedValue(
      createIssueRecord({
        articles: [
          createArticleRecord({
            imageAlt: "Descrizione editoriale immagine",
          }),
        ],
      }),
    );

    const result = await publicIssuesService.getCurrent();

    expect(result.articles[0]?.excerpt).toBe("Excerpt");
    expect(result.articles[0]?.imageAlt).toBe("Descrizione editoriale immagine");
  });

  it("resolves a preview from the target opening article", async () => {
    const previewIssueId = crypto.randomUUID();
    const previewArticle = createArticleRecord();
    publicIssuesRepositoryMock.getCurrent.mockResolvedValue(
      createIssueRecord({
        homeBlocks: [{ id: "preview", type: "preview", previewIssueId }],
        articles: [],
      }),
    );
    publicIssuesRepositoryMock.getPreviewById.mockResolvedValue({
      id: previewIssueId,
      title: "Issue futura",
      titleStyled: null,
      slug: "issue-futura",
      homeBlocks: [
        {
          id: "opening",
          type: "opening",
          articleIds: [previewArticle.id],
          featuredArticleId: previewArticle.id,
          featuredPlacement: "left",
        },
      ],
      articles: [previewArticle],
    });

    const result = await publicIssuesService.getCurrent();

    expect(result.previewIssues).toMatchObject([
      { id: previewIssueId, article: { id: previewArticle.id } },
    ]);
  });

  it("resolves invite blocks through open questionnaires only", async () => {
    const questionnaireId = crypto.randomUUID();
    const closedQuestionnaireId = crypto.randomUUID();
    const invite = {
      id: questionnaireId,
      title: "Questionario aperto",
      titleStyled: null,
      slug: "questionario-aperto",
      description: null,
      homeVariant: "black",
      estimatedMinutes: 2,
    };
    publicIssuesRepositoryMock.getCurrent.mockResolvedValue(
      createIssueRecord({
        homeBlocks: [
          { id: "invito", type: "questionnaireInvite", questionnaireId },
          { id: "invito-bis", type: "questionnaireInvite", questionnaireId },
          { id: "invito-vuoto", type: "questionnaireInvite", questionnaireId: null },
          { id: "analisi", type: "questionnaireAnalysis", questionnaireId: closedQuestionnaireId },
        ],
        articles: [],
      }),
    );
    publicQuestionnairesServiceMock.getOpenInvitesByIds.mockResolvedValue([invite]);

    const result = await publicIssuesService.getCurrent();

    expect(publicQuestionnairesServiceMock.getOpenInvitesByIds).toHaveBeenCalledWith([
      questionnaireId,
    ]);
    expect(result.questionnaireInvites).toEqual([invite]);
    expect(result.homeBlocks?.map((block) => block.id)).toEqual([
      "invito",
      "invito-bis",
      "invito-vuoto",
    ]);
  });

  it("loads published report teasers only for questionnaire report blocks", async () => {
    const questionnaireId = crypto.randomUUID();
    const teaser = {
      id: crypto.randomUUID(),
      questionnaireId,
      questionnaireSlug: "lavoro",
      title: "Che cosa ci avete detto",
      titleStyled: null,
      lede: null,
      href: "/questionari/lavoro/analisi",
      readingMinutes: 4,
      homeVariant: "black",
      keyFigures: [],
    };
    publicIssuesRepositoryMock.getCurrent.mockResolvedValue(
      createIssueRecord({
        homeBlocks: [
          { id: "risultati", type: "questionnaireReport", questionnaireId },
          { id: "risultati-vuoto", type: "questionnaireReport", questionnaireId: null },
        ],
        articles: [],
      }),
    );
    publicQuestionnaireReportsServiceMock.getPublishedTeasersByQuestionnaireIds.mockResolvedValue([
      teaser,
    ]);

    const result = await publicIssuesService.getCurrent();

    expect(
      publicQuestionnaireReportsServiceMock.getPublishedTeasersByQuestionnaireIds,
    ).toHaveBeenCalledWith([questionnaireId]);
    expect(result.questionnaireReports).toEqual([teaser]);
  });
});
