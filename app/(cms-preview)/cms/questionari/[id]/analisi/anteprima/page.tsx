import { forbidden, notFound } from "next/navigation";
import { Suspense } from "react";

import { PublicQuestionnaireReportPage } from "@/components/public/pages/public-questionnaire-report-page";
import { hasAnyCmsRole, requireCmsSession } from "@/lib/cms/auth";
import { resolveCmsRouteEntityIdOrNotFound } from "@/lib/cms/route-handling";
import { i18n } from "@/lib/i18n";
import { buildCmsMetadata } from "@/lib/seo";
import { questionnaireReportsPolicy } from "@/lib/server/modules/questionnaire-reports/policy";
import { publicQuestionnaireReportsService } from "@/lib/server/modules/questionnaire-reports/service/public";

export const metadata = buildCmsMetadata({
  title: `${i18n.cms.questionnaireReports.preview} ${i18n.cms.questionnaireReports.pageTitle}`,
  path: "/cms/questionari/[id]/analisi/anteprima",
});

type PreviewProps = { params: Promise<{ id: string }> };

async function PreviewContent({ params }: PreviewProps) {
  const id = resolveCmsRouteEntityIdOrNotFound((await params).id);
  const session = await requireCmsSession();
  if (!hasAnyCmsRole(session, questionnaireReportsPolicy.allowedRoles)) {
    forbidden();
  }
  const report = await publicQuestionnaireReportsService.getPreviewByQuestionnaireId(id);
  if (!report) notFound();
  return <PublicQuestionnaireReportPage report={report} showUnavailableFigures />;
}

export default function CmsQuestionnaireReportPreviewPage({ params }: PreviewProps) {
  return (
    <Suspense fallback={null}>
      <PreviewContent params={params} />
    </Suspense>
  );
}
