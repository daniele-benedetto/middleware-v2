import { describe, expect, it } from "vitest";

import { sortHomeArticles, type HomeIssueArticle } from "@/components/public/home/home-view-model";
import { resolveIssueHomeBlocks } from "@/components/public/home/resolve-issue-home-blocks";

import type { PublicCurrentIssueDetail } from "@/lib/public/types/issues";

const article = (overrides: Partial<HomeIssueArticle>): HomeIssueArticle => ({
  id: crypto.randomUUID(),
  slug: "article",
  title: "Article",
  titleStyled: null,
  excerpt: null,
  imageUrl: null,
  imageAlt: null,
  hasAudio: false,
  readingTimeMinutes: 1,
  publishedAt: "2026-01-01T00:00:00.000Z",
  categorySlug: "categoria",
  categoryName: "Categoria",
  authorName: null,
  ...overrides,
});

const issue = (
  articles: HomeIssueArticle[],
  homeBlocks: PublicCurrentIssueDetail["homeBlocks"] = null,
): PublicCurrentIssueDetail =>
  ({
    id: crypto.randomUUID(),
    title: "Issue",
    titleStyled: null,
    slug: "issue",
    description: null,
    homeBlocks,
    homeVariant: "black",
    publishedAt: "2026-01-01T00:00:00.000Z",
    articlesCount: articles.length,
    articles,
    courses: [],
    maps: [],
    previewIssues: [],
  }) as PublicCurrentIssueDetail;

describe("home view model", () => {
  it("sorts articles by published date", () => {
    const older = article({
      id: crypto.randomUUID(),
      publishedAt: "2026-01-01T00:00:00.000Z",
    });
    const newer = article({
      id: crypto.randomUUID(),
      publishedAt: "2026-01-02T00:00:00.000Z",
    });

    expect(sortHomeArticles([newer, older])).toEqual([older, newer]);
  });

  it("composes issue-level homeBlocks preserving featured article", () => {
    const lead = article({ id: crypto.randomUUID(), title: "Lead" });
    const coreA = article({ id: crypto.randomUUID(), title: "Core A" });
    const coreB = article({ id: crypto.randomUUID(), title: "Core B" });

    expect(
      resolveIssueHomeBlocks(
        issue(
          [coreB, lead, coreA],
          [
            {
              id: "apertura",
              type: "opening",
              articleIds: [lead.id],
              featuredArticleId: lead.id,
              featuredPlacement: "left",
            },
            {
              id: "campo",
              type: "body",
              articleIds: [coreA.id, coreB.id],
              featuredArticleId: coreB.id,
              featuredPlacement: "right",
            },
          ],
        ),
      ),
    ).toMatchObject([
      {
        id: "apertura",
        type: "opening",
        articles: [{ title: "Lead" }],
        featuredArticle: { title: "Lead" },
      },
      {
        id: "campo",
        type: "body",
        articles: [{ title: "Core A" }, { title: "Core B" }],
        featuredArticle: { title: "Core B" },
        featuredPlacement: "right",
      },
    ]);
  });

  it("does not compose narrative blocks when homeBlocks are not configured", () => {
    const articles = Array.from({ length: 4 }, (_, index) =>
      article({
        id: crypto.randomUUID(),
        title: `Article ${index + 1}`,
        publishedAt: `2026-01-0${index + 1}T00:00:00.000Z`,
      }),
    );

    expect(resolveIssueHomeBlocks(issue([...articles].reverse()))).toEqual([]);
  });

  it("composes course blocks without issue articles", () => {
    const courseId = crypto.randomUUID();
    const input = issue([], [{ id: "course", type: "course", courseId }]);
    input.courses = [
      {
        id: courseId,
        title: "Contro-formazione",
        titleStyled: null,
        slug: "contro-formazione",
        description: null,
        homeVariant: "black",
        publishedAt: "2026-01-01T00:00:00.000Z",
        lessonsCount: 0,
        lessons: [],
      },
    ];

    expect(resolveIssueHomeBlocks(input)).toMatchObject([
      { id: "course", type: "course", course: { id: courseId } },
    ]);
  });

  it("composes a preview block without assigning its article to the host issue", () => {
    const previewIssueId = crypto.randomUUID();
    const previewArticle = article({ id: crypto.randomUUID(), title: "Opening preview" });
    const input = issue([], [{ id: "preview", type: "preview", previewIssueId }]);
    input.previewIssues = [
      {
        id: previewIssueId,
        title: "Numero successivo",
        titleStyled: null,
        slug: "numero-successivo",
        homeVariant: "black",
        article: previewArticle,
      },
    ];

    expect(resolveIssueHomeBlocks(input)).toMatchObject([
      {
        id: "preview",
        type: "preview",
        previewIssue: {
          id: previewIssueId,
          article: { id: previewArticle.id, title: "Opening preview" },
        },
      },
    ]);
  });

  it("omits configured blocks with no assigned articles", () => {
    const lead = article({
      id: crypto.randomUUID(),
      title: "Lead",
      publishedAt: "2026-01-01T00:00:00.000Z",
    });

    expect(
      resolveIssueHomeBlocks(
        issue(
          [lead],
          [
            {
              id: "apertura",
              type: "opening",
              articleIds: [lead.id],
              featuredArticleId: lead.id,
              featuredPlacement: "left",
            },
            {
              id: "vuoto",
              type: "body",
              articleIds: [],
              featuredArticleId: null,
              featuredPlacement: "left",
            },
          ],
        ),
      ),
    ).toMatchObject([{ id: "apertura", articles: [{ title: "Lead" }] }]);
  });

  it("shows an invite block only while its questionnaire is open", () => {
    const questionnaireId = crypto.randomUUID();
    const invite = {
      id: questionnaireId,
      title: "Questionario aperto",
      titleStyled: null,
      slug: "questionario-aperto",
      description: null,
      homeVariant: "black" as const,
      estimatedMinutes: 2,
      firstQuestion: null,
    };
    const homeBlocks: PublicCurrentIssueDetail["homeBlocks"] = [
      { id: "invito", type: "questionnaireInvite", questionnaireId },
    ];

    expect(
      resolveIssueHomeBlocks({ ...issue([], homeBlocks), questionnaireInvites: [invite] }),
    ).toEqual([{ id: "invito", type: "questionnaireInvite", questionnaireInvite: invite }]);
    expect(resolveIssueHomeBlocks({ ...issue([], homeBlocks), questionnaireInvites: [] })).toEqual(
      [],
    );
    expect(resolveIssueHomeBlocks(issue([], homeBlocks))).toEqual([]);
  });

  it("resolves report blocks only when the report teaser is published", () => {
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
      homeVariant: "black" as const,
      keyFigures: [],
    };
    const homeBlocks: PublicCurrentIssueDetail["homeBlocks"] = [
      { id: "risultati", type: "questionnaireReport", questionnaireId },
    ];

    expect(
      resolveIssueHomeBlocks({ ...issue([], homeBlocks), questionnaireReports: [teaser] }),
    ).toEqual([{ id: "risultati", type: "questionnaireReport", questionnaireReport: teaser }]);
    expect(resolveIssueHomeBlocks(issue([], homeBlocks))).toEqual([]);
  });

  it("never turns an invite block into an analysis block once the questionnaire closes", () => {
    const questionnaireId = crypto.randomUUID();
    const closedIssue = {
      ...issue([], [{ id: "invito", type: "questionnaireInvite", questionnaireId }]),
      questionnaireInvites: [],
      questionnaireAnalyses: [{ id: questionnaireId }],
    } as unknown as PublicCurrentIssueDetail;

    expect(resolveIssueHomeBlocks(closedIssue)).toEqual([]);
  });
});
