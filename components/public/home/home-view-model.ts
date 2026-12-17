import { getIssueOrderIndex } from "@/lib/public/format/issue";
import { extractPlainText } from "@/lib/rich-text/plain-text";

import type { PublicCurrentIssueDetail, PublicIssueListItem } from "@/lib/public/types/issues";
import type { PublicCourseDetailDto } from "@/lib/server/modules/courses/dto/public";
import type { PublicIssuePreviewDto } from "@/lib/server/modules/issues/dto/public";
import type { PublicMapTeaserDto } from "@/lib/server/modules/maps/dto/public";
import type { PublicQuestionnaireReportTeaserDto } from "@/lib/server/modules/questionnaire-reports/dto/public";
import type { PublicQuestionnaireInviteDto } from "@/lib/server/modules/questionnaires/dto/invite";

export type HomeIssueArticle = PublicCurrentIssueDetail["articles"][number];

export type NarrativeHomeBlock = {
  id: string;
  type: "opening" | "body" | "rupture" | "closing";
  articles: HomeIssueArticle[];
  featuredArticle: HomeIssueArticle | null;
  featuredPlacement: "left" | "right";
};

export type CourseHomeBlock = {
  id: string;
  type: "course";
  course: PublicCourseDetailDto;
};

export type MapHomeBlock = { id: string; type: "map"; map: PublicMapTeaserDto };
export type QuestionnaireInviteHomeBlock = {
  id: string;
  type: "questionnaireInvite";
  questionnaireInvite: PublicQuestionnaireInviteDto;
};

export type QuestionnaireReportHomeBlock = {
  id: string;
  type: "questionnaireReport";
  questionnaireReport: PublicQuestionnaireReportTeaserDto;
};

export type PreviewHomeBlock = {
  id: string;
  type: "preview";
  previewIssue: PublicIssuePreviewDto;
};

export type ResolvedHomeBlock =
  | NarrativeHomeBlock
  | CourseHomeBlock
  | MapHomeBlock
  | QuestionnaireInviteHomeBlock
  | QuestionnaireReportHomeBlock
  | PreviewHomeBlock;

export function sortHomeArticles(articles: HomeIssueArticle[]) {
  return [...articles].sort((a, b) => {
    return new Date(a.publishedAt).getTime() - new Date(b.publishedAt).getTime();
  });
}

export function getIssuePlainDescription(issue: PublicCurrentIssueDetail | PublicIssueListItem) {
  if (typeof issue.description === "string") {
    return issue.description;
  }

  return extractPlainText(issue.description);
}

export function getArchiveIssues(
  issues: PublicIssueListItem[],
  currentIssue: PublicCurrentIssueDetail | null,
) {
  return issues.filter((issue) => issue.id !== currentIssue?.id);
}

export function getIssueOrderLabel(
  issues: PublicIssueListItem[],
  currentIssue: PublicCurrentIssueDetail,
  formatter: (order: number) => string,
) {
  return formatter(getIssueOrderIndex(issues, currentIssue.id));
}
