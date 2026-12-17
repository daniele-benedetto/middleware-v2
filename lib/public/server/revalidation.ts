import "server-only";

import { revalidateTag } from "next/cache";

import { PUBLIC_ARTICLE_PAGE_CACHE_TAG } from "@/lib/public/server/article-page";
import { PUBLIC_ARTICLES_ARCHIVE_CACHE_TAG } from "@/lib/public/server/articles-archive";
import { PUBLIC_COURSE_PAGE_CACHE_TAG } from "@/lib/public/server/course-page";
import { PUBLIC_HOME_CACHE_TAG } from "@/lib/public/server/home";
import { PUBLIC_ISSUE_PAGE_CACHE_TAG } from "@/lib/public/server/issue-page";
import { PUBLIC_ISSUES_ARCHIVE_CACHE_TAG } from "@/lib/public/server/issues-archive";
import { PUBLIC_MAP_PAGE_CACHE_TAG } from "@/lib/public/server/map-page";
import { PUBLIC_NAVIGATION_CACHE_TAG } from "@/lib/public/server/navigation-cache";
import { PUBLIC_PAGE_CACHE_TAG } from "@/lib/public/server/page";
import {
  getPublicQuestionnaireAnalysisCacheTag,
  getPublicQuestionnaireInviteCacheTag,
  PUBLIC_QUESTIONNAIRE_PAGE_CACHE_TAG,
} from "@/lib/public/server/questionnaire-page";
import {
  getPublicQuestionnaireReportCacheTag,
  PUBLIC_QUESTIONNAIRE_REPORT_CACHE_TAG,
} from "@/lib/public/server/questionnaire-report-page";
import { PUBLIC_SITEMAP_CACHE_TAG } from "@/lib/public/server/sitemap";
import { PUBLIC_MEDIA_CACHE_TAG } from "@/lib/server/modules/media/service/public";

function revalidatePublicTag(tag: string) {
  revalidateTag(tag, { expire: 0 });
}

export function revalidatePublicArticleContent() {
  revalidatePublicTag(PUBLIC_ARTICLES_ARCHIVE_CACHE_TAG);
  revalidatePublicTag(PUBLIC_ARTICLE_PAGE_CACHE_TAG);
  revalidatePublicTag(PUBLIC_HOME_CACHE_TAG);
  revalidatePublicTag(PUBLIC_ISSUE_PAGE_CACHE_TAG);
  revalidatePublicTag(PUBLIC_ISSUES_ARCHIVE_CACHE_TAG);
  revalidatePublicTag(PUBLIC_MEDIA_CACHE_TAG);
  revalidatePublicTag(PUBLIC_SITEMAP_CACHE_TAG);
}

export function revalidatePublicIssueContent() {
  revalidatePublicTag(PUBLIC_ARTICLES_ARCHIVE_CACHE_TAG);
  revalidatePublicTag(PUBLIC_HOME_CACHE_TAG);
  revalidatePublicTag(PUBLIC_ISSUE_PAGE_CACHE_TAG);
  revalidatePublicTag(PUBLIC_ARTICLE_PAGE_CACHE_TAG);
  revalidatePublicTag(PUBLIC_ISSUES_ARCHIVE_CACHE_TAG);
  revalidatePublicTag(PUBLIC_MEDIA_CACHE_TAG);
  revalidatePublicTag(PUBLIC_SITEMAP_CACHE_TAG);
}

export function revalidatePublicCourseContent() {
  revalidatePublicTag(PUBLIC_COURSE_PAGE_CACHE_TAG);
  revalidatePublicTag(PUBLIC_HOME_CACHE_TAG);
  revalidatePublicTag(PUBLIC_ISSUE_PAGE_CACHE_TAG);
  revalidatePublicTag(PUBLIC_MEDIA_CACHE_TAG);
  revalidatePublicTag(PUBLIC_SITEMAP_CACHE_TAG);
}

export function revalidatePublicMapContent() {
  revalidatePublicTag(PUBLIC_HOME_CACHE_TAG);
  revalidatePublicTag(PUBLIC_ISSUE_PAGE_CACHE_TAG);
  revalidatePublicTag(PUBLIC_MAP_PAGE_CACHE_TAG);
  revalidatePublicTag(PUBLIC_SITEMAP_CACHE_TAG);
}

export function revalidatePublicQuestionnaireAnalysisContent(questionnaireId?: string) {
  revalidatePublicTag(PUBLIC_HOME_CACHE_TAG);
  revalidatePublicTag(PUBLIC_ISSUE_PAGE_CACHE_TAG);
  revalidatePublicTag(PUBLIC_QUESTIONNAIRE_PAGE_CACHE_TAG);
  if (questionnaireId) {
    revalidatePublicTag(getPublicQuestionnaireAnalysisCacheTag(questionnaireId));
  }
}

export function revalidatePublicQuestionnaireInviteContent(questionnaireId?: string) {
  revalidatePublicTag(PUBLIC_HOME_CACHE_TAG);
  revalidatePublicTag(PUBLIC_ISSUE_PAGE_CACHE_TAG);
  revalidatePublicTag(PUBLIC_QUESTIONNAIRE_PAGE_CACHE_TAG);
  if (questionnaireId) {
    revalidatePublicTag(getPublicQuestionnaireInviteCacheTag(questionnaireId));
  }
}

export function revalidatePublicQuestionnaireReportContent(questionnaireId: string) {
  revalidatePublicTag(PUBLIC_HOME_CACHE_TAG);
  revalidatePublicTag(PUBLIC_ISSUE_PAGE_CACHE_TAG);
  revalidatePublicTag(PUBLIC_SITEMAP_CACHE_TAG);
  revalidatePublicTag(PUBLIC_QUESTIONNAIRE_REPORT_CACHE_TAG);
  revalidatePublicTag(getPublicQuestionnaireReportCacheTag(questionnaireId));
}

export function revalidatePublicPageContent() {
  revalidatePublicTag(PUBLIC_PAGE_CACHE_TAG);
  revalidatePublicTag(PUBLIC_MEDIA_CACHE_TAG);
  revalidatePublicTag(PUBLIC_SITEMAP_CACHE_TAG);
}

export function revalidatePublicNavigation() {
  revalidatePublicTag(PUBLIC_NAVIGATION_CACHE_TAG);
}
