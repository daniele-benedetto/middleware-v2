import { HomeFeatureBlock } from "@/components/public/sections/home-feature/home-feature-block";
import { QuestionnaireQuestionPreview } from "@/components/public/sections/questionnaires/questionnaire-question-preview";
import { i18n } from "@/lib/i18n/public";

import type { QuestionnaireInviteHomeBlock as QuestionnaireInviteHomeBlockData } from "@/components/public/home/home-view-model";

export function QuestionnaireInviteHomeBlock({
  block,
}: {
  block: QuestionnaireInviteHomeBlockData;
}) {
  const invite = block.questionnaireInvite;
  const text = i18n.public.questionnaireInvite;

  return (
    <HomeFeatureBlock
      titleId={`questionnaire-invite-title-${block.id}`}
      variant={invite.homeVariant}
      meta={[text.kicker, text.minutesLabel(invite.estimatedMinutes)]}
      title={invite.title}
      titleStyled={invite.titleStyled}
      lede={invite.description ?? text.fallbackLede}
      dataAttributes={{ "data-questionnaire-id": invite.id }}
      link={{
        href: `/questionari/${invite.slug}`,
        analytics: {
          contentType: "questionnaire",
          slug: invite.slug,
          source: "issue_questionnaire_invite",
          position: "questionnaire_invite",
        },
      }}
      panel={
        invite.firstQuestion
          ? {
              fit: "center",
              content: (
                <QuestionnaireQuestionPreview
                  question={invite.firstQuestion}
                  variant={invite.homeVariant}
                />
              ),
            }
          : null
      }
    />
  );
}
