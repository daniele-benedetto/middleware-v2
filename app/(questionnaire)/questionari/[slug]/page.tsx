import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PublicQuestionnairePage } from "@/components/public/pages/public-questionnaire-page";
import { QuestionnaireIntroSkeleton } from "@/components/public/questionnaires/questionnaire-skeleton";
import { i18n } from "@/lib/i18n";
import { getPublicQuestionnairePageData } from "@/lib/public/server/questionnaire-page";
import { getQuestionnaireResponderStatus } from "@/lib/public/server/questionnaire-responder";
import { buildPageMetadata } from "@/lib/seo";

import type { Metadata } from "next";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const questionnaire = await getPublicQuestionnairePageData(slug);
  return questionnaire
    ? buildPageMetadata({
        title: questionnaire.title,
        path: `/questionari/${questionnaire.slug}`,
        index: false,
      })
    : buildPageMetadata({
        title: i18n.public.metadata.questionnaireNotFound,
        path: `/questionari/${slug}`,
        index: false,
      });
}

async function Content({ params }: Props) {
  const questionnaire = await getPublicQuestionnairePageData((await params).slug);
  if (!questionnaire) notFound();
  const responder = questionnaire.isClosed
    ? { hasResponded: false, isKnown: true }
    : await getQuestionnaireResponderStatus(questionnaire.id);
  return <PublicQuestionnairePage questionnaire={questionnaire} responder={responder} />;
}

export default function PublicQuestionnaireRoute({ params }: Props) {
  return (
    <Suspense fallback={<QuestionnaireIntroSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}
