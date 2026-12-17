import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { getPublicMapHref } from "@/lib/maps/href";
import { prisma } from "@/lib/prisma";
import {
  PUBLIC_STATIC_PAGE_SLUGS,
  getPublicStaticPagePath,
  isPublicStaticPageSlug,
} from "@/lib/public/pages/static-pages";
import { getQuestionnaireReportHref } from "@/lib/questionnaire-reports/href";
import { publicMapsService } from "@/lib/server/modules/maps/service/public";
import { publicQuestionnaireReportsRepository } from "@/lib/server/modules/questionnaire-reports/repository/public";

export const PUBLIC_SITEMAP_CACHE_TAG = "public-sitemap";

export type SitemapEntry = {
  path: string;
  lastModified?: Date;
};

export type PublicSitemapData = {
  homeLastModified?: Date;
  articlesArchiveLastModified?: Date;
  issuesArchiveLastModified?: Date;
  coursesArchiveLastModified?: Date;
  articles: SitemapEntry[];
  issues: SitemapEntry[];
  courses: SitemapEntry[];
  lessons: SitemapEntry[];
  questionnaireReports: SitemapEntry[];
  maps: SitemapEntry[];
  staticPages: SitemapEntry[];
};

const PUBLISHED_ISSUE_FILTER = {
  isActive: true,
  publishedAt: { not: null },
} as const;

function toLastModified(
  updatedAt: Date | null | undefined,
  publishedAt: Date | null | undefined,
): Date | undefined {
  return updatedAt ?? publishedAt ?? undefined;
}

async function getHomeLastModified() {
  const currentIssue = await prisma.issue.findFirst({
    where: PUBLISHED_ISSUE_FILTER,
    orderBy: { publishedAt: "desc" },
    select: { publishedAt: true, updatedAt: true },
  });

  return toLastModified(currentIssue?.updatedAt, currentIssue?.publishedAt);
}

async function getLatestUpdatedAt(model: "article" | "issue" | "course") {
  const record =
    model === "article"
      ? await prisma.article.findFirst({
          where: { status: "PUBLISHED", publishedAt: { not: null } },
          orderBy: { updatedAt: "desc" },
          select: { updatedAt: true, publishedAt: true },
        })
      : model === "issue"
        ? await prisma.issue.findFirst({
            where: PUBLISHED_ISSUE_FILTER,
            orderBy: { updatedAt: "desc" },
            select: { updatedAt: true, publishedAt: true },
          })
        : await prisma.course.findFirst({
            where: PUBLISHED_ISSUE_FILTER,
            orderBy: { updatedAt: "desc" },
            select: { updatedAt: true, publishedAt: true },
          });

  return toLastModified(record?.updatedAt, record?.publishedAt);
}

async function getArticleEntries(): Promise<SitemapEntry[]> {
  const articles = await prisma.article.findMany({
    where: {
      status: "PUBLISHED",
      publishedAt: { not: null },
    },
    orderBy: { publishedAt: "desc" },
    select: { slug: true, publishedAt: true, updatedAt: true },
  });

  return articles.map((article) => ({
    path: `/articoli/${article.slug}`,
    lastModified: toLastModified(article.updatedAt, article.publishedAt),
  }));
}

async function getIssueEntries(): Promise<SitemapEntry[]> {
  const issues = await prisma.issue.findMany({
    where: PUBLISHED_ISSUE_FILTER,
    orderBy: { publishedAt: "desc" },
    select: { slug: true, publishedAt: true, updatedAt: true },
  });

  return issues.map((issue) => ({
    path: `/uscite/${issue.slug}`,
    lastModified: toLastModified(issue.updatedAt, issue.publishedAt),
  }));
}

async function getCourseEntries(): Promise<SitemapEntry[]> {
  const courses = await prisma.course.findMany({
    where: PUBLISHED_ISSUE_FILTER,
    orderBy: { publishedAt: "desc" },
    select: { slug: true, publishedAt: true, updatedAt: true },
  });

  return courses.map((course) => ({
    path: `/contro-formazione/${course.slug}`,
    lastModified: toLastModified(course.updatedAt, course.publishedAt),
  }));
}

async function getLessonEntries(): Promise<SitemapEntry[]> {
  const lessons = await prisma.lesson.findMany({
    where: {
      status: "PUBLISHED",
      publishedAt: { not: null },
      course: PUBLISHED_ISSUE_FILTER,
    },
    orderBy: { publishedAt: "desc" },
    select: {
      slug: true,
      publishedAt: true,
      updatedAt: true,
      course: { select: { slug: true } },
    },
  });

  return lessons.map((lesson) => ({
    path: `/contro-formazione/${lesson.course.slug}/${lesson.slug}`,
    lastModified: toLastModified(lesson.updatedAt, lesson.publishedAt),
  }));
}

async function getQuestionnaireReportEntries(): Promise<SitemapEntry[]> {
  const reports = await publicQuestionnaireReportsRepository.listPublishedSlugs();

  return reports.map((report) => ({
    path: getQuestionnaireReportHref(report.questionnaire.slug),
    lastModified: toLastModified(report.updatedAt, report.publishedAt),
  }));
}

async function getStaticPageEntries(): Promise<SitemapEntry[]> {
  const pages = await prisma.page.findMany({
    where: {
      status: "PUBLISHED",
      publishedAt: { not: null },
      slug: { in: [...PUBLIC_STATIC_PAGE_SLUGS] },
    },
    orderBy: { publishedAt: "desc" },
    select: { slug: true, publishedAt: true, updatedAt: true },
  });

  return pages.flatMap((page) => {
    if (!isPublicStaticPageSlug(page.slug)) {
      return [];
    }

    return [
      {
        path: getPublicStaticPagePath(page.slug),
        lastModified: toLastModified(page.updatedAt, page.publishedAt),
      },
    ];
  });
}

async function getMapEntries(): Promise<SitemapEntry[]> {
  const maps = await publicMapsService.listPublished();
  return maps.map((map) => ({ path: getPublicMapHref(map.slug), lastModified: map.updatedAt }));
}

async function resolveOrEmpty(
  label: string,
  load: () => Promise<SitemapEntry[]>,
): Promise<SitemapEntry[]> {
  try {
    return await load();
  } catch (error) {
    console.error(`sitemap ${label} failed`, error);
    return [];
  }
}

export async function getPublicSitemapData(): Promise<PublicSitemapData> {
  "use cache";
  cacheLife("hours");
  cacheTag(PUBLIC_SITEMAP_CACHE_TAG);

  const [
    homeLastModified,
    articlesArchiveLastModified,
    issuesArchiveLastModified,
    coursesArchiveLastModified,
    articles,
    issues,
    courses,
    lessons,
    questionnaireReports,
    maps,
    staticPages,
  ] = await Promise.all([
    getHomeLastModified().catch((error) => {
      console.error("sitemap home lastModified failed", error);
      return undefined;
    }),
    getLatestUpdatedAt("article").catch(() => undefined),
    getLatestUpdatedAt("issue").catch(() => undefined),
    getLatestUpdatedAt("course").catch(() => undefined),
    resolveOrEmpty("published articles", getArticleEntries),
    resolveOrEmpty("published issues", getIssueEntries),
    resolveOrEmpty("published courses", getCourseEntries),
    resolveOrEmpty("published lessons", getLessonEntries),
    resolveOrEmpty("published questionnaire reports", getQuestionnaireReportEntries),
    resolveOrEmpty("published maps", getMapEntries),
    resolveOrEmpty("published static pages", getStaticPageEntries),
  ]);

  return {
    homeLastModified,
    articlesArchiveLastModified,
    issuesArchiveLastModified,
    coursesArchiveLastModified,
    articles,
    issues,
    courses,
    lessons,
    questionnaireReports,
    maps,
    staticPages,
  };
}
