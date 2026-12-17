import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { getPublicQuestionnaireAnalysisCacheTag } from "@/lib/public/server/questionnaire-page";
import { publicQuestionnaireReportsService } from "@/lib/server/modules/questionnaire-reports/service/public";

import type { PublicQuestionnaireReportDto } from "@/lib/server/modules/questionnaire-reports/dto/public";

export const PUBLIC_QUESTIONNAIRE_REPORT_CACHE_TAG = "public-questionnaire-report";

export function getPublicQuestionnaireReportCacheTag(questionnaireId: string) {
  return `${PUBLIC_QUESTIONNAIRE_REPORT_CACHE_TAG}:${questionnaireId}`;
}

export async function getPublicQuestionnaireReportPageData(
  slug: string,
): Promise<PublicQuestionnaireReportDto | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(PUBLIC_QUESTIONNAIRE_REPORT_CACHE_TAG);

  const report = await publicQuestionnaireReportsService.getPublishedByQuestionnaireSlug(slug);
  if (report) {
    cacheTag(
      getPublicQuestionnaireReportCacheTag(report.questionnaireId),
      getPublicQuestionnaireAnalysisCacheTag(report.questionnaireId),
    );
  }
  return report;
}
