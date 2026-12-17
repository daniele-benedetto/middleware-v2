import { forbidden } from "next/navigation";

import { CmsQuestionnaireReportScreen } from "@/features/cms/questionnaire-reports/screens/questionnaire-report-screen";
import { hasAnyCmsRole, requireCmsSession } from "@/lib/cms/auth";
import { resolveCmsRouteEntityIdOrNotFound } from "@/lib/cms/route-handling";
import { i18n } from "@/lib/i18n";
import { buildCmsMetadata } from "@/lib/seo";
import { questionnaireReportsPolicy } from "@/lib/server/modules/questionnaire-reports/policy";

export const metadata = buildCmsMetadata({
  title: i18n.cms.questionnaireReports.pageTitle,
  path: "/cms/questionari/[id]/analisi",
});

export default async function CmsQuestionnaireReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const id = resolveCmsRouteEntityIdOrNotFound((await params).id);
  const session = await requireCmsSession();
  if (!hasAnyCmsRole(session, questionnaireReportsPolicy.allowedRoles)) {
    forbidden();
  }
  return <CmsQuestionnaireReportScreen questionnaireId={id} />;
}
