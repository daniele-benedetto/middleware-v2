import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PublicQuestionnaireReportPage } from "@/components/public/pages/public-questionnaire-report-page";
import { PublicPageFallback } from "@/components/public/public-page-fallback";
import { i18n } from "@/lib/i18n";
import { getPublicQuestionnaireReportPageData } from "@/lib/public/server/questionnaire-report-page";
import { buildPageMetadata } from "@/lib/seo";

import type { Metadata } from "next";

type Props = { params: Promise<{ slug: string }> };

function getReportPath(slug: string) {
  return `/questionari/${slug}/analisi`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const report = await getPublicQuestionnaireReportPageData(slug);
  return report
    ? buildPageMetadata({
        title: report.title,
        description: report.lede ?? undefined,
        path: getReportPath(slug),
      })
    : buildPageMetadata({
        title: i18n.public.metadata.questionnaireReportNotFound,
        path: getReportPath(slug),
        index: false,
      });
}

async function Content({ params }: Props) {
  const report = await getPublicQuestionnaireReportPageData((await params).slug);
  if (!report) notFound();
  return <PublicQuestionnaireReportPage report={report} />;
}

export default function PublicQuestionnaireReportRoute({ params }: Props) {
  return (
    <Suspense fallback={<PublicPageFallback />}>
      <Content params={params} />
    </Suspense>
  );
}
