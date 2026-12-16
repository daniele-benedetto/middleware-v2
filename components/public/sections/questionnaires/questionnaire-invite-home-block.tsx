import { ArrowRight } from "lucide-react";

import { courseVariantClasses } from "@/components/public/course-variant";
import { publicContentClassName, publicTypography } from "@/components/public/primitives";
import { StyledTitle } from "@/components/public/styled-title";
import { TrackedPublicLink } from "@/components/public/tracked-public-link";
import { i18n } from "@/lib/i18n/public";
import { publicAnalyticsEvents } from "@/lib/public/analytics";
import { cn } from "@/lib/utils";

import type { QuestionnaireInviteHomeBlock as QuestionnaireInviteHomeBlockData } from "@/components/public/home/home-view-model";
import type { QuestionnaireHomeVariant } from "@/lib/server/modules/questionnaires/schema";

const inviteCtaClasses: Record<QuestionnaireHomeVariant, string> = {
  default: "bg-foreground text-background focus-visible:outline-accent md:hover:bg-accent",
  red: "bg-foreground text-background focus-visible:outline-foreground md:hover:bg-background md:hover:text-foreground",
  black:
    "bg-accent text-background focus-visible:outline-accent md:hover:bg-background md:hover:text-foreground",
};

const inviteMetaMarkerClasses: Record<QuestionnaireHomeVariant, string> = {
  default: "bg-accent",
  red: "bg-foreground",
  black: "bg-accent",
};

function InviteMeta({
  items,
  className,
  markerClassName,
}: {
  items: string[];
  className: string;
  markerClassName: string;
}) {
  return (
    <ul className={cn("flex flex-wrap items-center gap-x-4 gap-y-2", className)}>
      {items.map((item, index) => (
        <li key={item} className="flex items-center gap-4">
          {index > 0 ? (
            <span className={cn("size-1.5 shrink-0", markerClassName)} aria-hidden="true" />
          ) : null}
          {item}
        </li>
      ))}
    </ul>
  );
}

export function QuestionnaireInviteHomeBlock({
  block,
}: {
  block: QuestionnaireInviteHomeBlockData;
}) {
  const invite = block.questionnaireInvite;
  const variant = courseVariantClasses[invite.homeVariant];
  const text = i18n.public.questionnaireInvite;
  const titleId = `questionnaire-invite-title-${block.id}`;

  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        "my-10 flex min-h-[calc(100svh-var(--public-issue-chrome-height))] scroll-mt-[var(--public-issue-anchor-offset)] md:my-12",
        variant.surface,
      )}
      data-questionnaire-id={invite.id}
    >
      <div
        className={cn(
          publicContentClassName,
          "flex w-full flex-col justify-between gap-12 py-12 md:gap-16 md:py-16 lg:py-20",
        )}
      >
        <div>
          <h2
            id={titleId}
            className={cn(
              publicTypography.leadArticleTitle,
              "pb-[0.08em] text-balance md:w-3/4",
              variant.title,
            )}
          >
            <StyledTitle
              title={invite.title}
              titleStyled={invite.titleStyled}
              primaryClassName={variant.titlePrimary}
            />
          </h2>
          <p
            className={cn(
              "mt-8 font-editorial text-[clamp(20px,2.4vw,34px)] leading-[1.32] md:mt-12",
              variant.description,
            )}
          >
            {invite.description ?? text.fallbackLede}
          </p>
        </div>
        <div
          className={cn(
            "flex flex-col gap-6 border-t-2 pt-6 sm:flex-row sm:items-center sm:justify-between md:pt-8",
            variant.border,
          )}
        >
          <InviteMeta
            items={[text.minutesLabel(invite.estimatedMinutes), text.anonymousLabel]}
            className={cn(publicTypography.smallKicker, variant.meta)}
            markerClassName={inviteMetaMarkerClasses[invite.homeVariant]}
          />
          <TrackedPublicLink
            href={`/questionari/${invite.slug}`}
            analyticsEventName={publicAnalyticsEvents.contentCardClick}
            analyticsEventData={{
              content_type: "questionnaire",
              slug: invite.slug,
              source: "issue_questionnaire_invite",
              position: "questionnaire_invite",
            }}
            className={cn(
              "group/cta inline-flex min-h-14 items-center justify-between gap-4 px-6 py-4 font-heading text-[13px] font-extrabold tracking-[0.1em] uppercase transition-colors duration-(--motion-fast) focus-visible:outline-3 focus-visible:outline-offset-4 sm:justify-start sm:text-sm",
              inviteCtaClasses[invite.homeVariant],
            )}
          >
            {text.cta}
            <ArrowRight
              className="size-5 shrink-0 transition-transform duration-(--motion-base) motion-safe:md:group-hover/cta:translate-x-1"
              aria-hidden
            />
          </TrackedPublicLink>
        </div>
      </div>
    </section>
  );
}
