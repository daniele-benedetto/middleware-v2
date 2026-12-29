import { ArrowRight, RotateCcw } from "lucide-react";

import { PublicLink } from "@/components/public/public-link";
import { QuestionnaireActionsSkeleton } from "@/components/public/questionnaires/questionnaire-skeleton";
import {
  isSafeHref,
  primaryCtaClass,
  questionnaireColumnClass,
  questionnaireType,
  secondaryCtaClass,
} from "@/components/public/questionnaires/questionnaire-ui";
import { PublicRichText } from "@/components/public/rich-text";
import { StyledTitle } from "@/components/public/styled-title";
import { i18n } from "@/lib/i18n/public";
import { cn } from "@/lib/utils";

import type { PublicQuestionnaireDto } from "@/lib/server/modules/questionnaires/dto/public";

const introTextClass =
  "max-w-[60ch] font-editorial text-[clamp(18px,2.4vw,20px)] leading-[1.55] text-body-text";

function QuestionnaireIntroActions({
  isLoading,
  hasDraft,
  resumeMessage,
  onStart,
}: {
  isLoading: boolean;
  hasDraft: boolean;
  resumeMessage: string;
  onStart: (restoreDraft: boolean) => void;
}) {
  const text = i18n.public.questionnaire;

  if (isLoading) return <QuestionnaireActionsSkeleton />;

  if (!hasDraft) {
    return (
      <div className="mt-8">
        <button type="button" className={primaryCtaClass} onClick={() => onStart(false)}>
          {text.startCta}
          <ArrowRight className="size-4" aria-hidden />
        </button>
      </div>
    );
  }

  return (
    <div className="mt-8">
      {resumeMessage ? (
        <p className={cn(questionnaireType.body, "mb-4 max-w-[52ch]")}>{resumeMessage}</p>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={primaryCtaClass} onClick={() => onStart(true)}>
          <RotateCcw className="size-4" aria-hidden />
          {text.resumeCta}
        </button>
        <button type="button" className={secondaryCtaClass} onClick={() => onStart(false)}>
          {text.restartCta}
        </button>
      </div>
    </div>
  );
}

function QuestionnairePrivacyNotice({ notice, href }: { notice?: string; href?: string }) {
  const safeHref = isSafeHref(href) ? href : null;

  return (
    <p className={cn(questionnaireType.help, "mt-6 max-w-[60ch] whitespace-pre-line")}>
      {i18n.public.questionnaire.progressSavedNotice}
      {notice ? ` ${notice}` : null}
      {safeHref ? " " : null}
      {safeHref ? (
        <PublicLink
          href={safeHref}
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent underline underline-offset-3 hover:text-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {i18n.public.questionnaire.privacyLinkLabel}
        </PublicLink>
      ) : null}
    </p>
  );
}

export function QuestionnaireIntro({
  questionnaire,
  isLoading,
  hasDraft,
  onStart,
}: {
  questionnaire: PublicQuestionnaireDto;
  isLoading: boolean;
  hasDraft: boolean;
  onStart: (restoreDraft: boolean) => void;
}) {
  const { definition } = questionnaire;

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex flex-1 bg-background py-10 focus:outline-none sm:py-16"
    >
      <section className={questionnaireColumnClass}>
        <div data-page-reveal="body">
          <h1 className="max-w-[14ch] font-heading text-[clamp(40px,9vw,72px)] leading-[0.9] font-black tracking-[-0.05em] text-foreground">
            <StyledTitle title={questionnaire.title} titleStyled={questionnaire.titleStyled} />
          </h1>
          {questionnaire.descriptionRich ? (
            <PublicRichText
              value={questionnaire.descriptionRich}
              className={cn(introTextClass, "mt-8")}
            />
          ) : null}
          {definition.copy.introduction ? (
            <p className={cn(introTextClass, "mt-6 whitespace-pre-line")}>
              {definition.copy.introduction}
            </p>
          ) : null}
          <QuestionnaireIntroActions
            isLoading={isLoading}
            hasDraft={hasDraft}
            resumeMessage={definition.copy.resumeMessage}
            onStart={onStart}
          />
          <QuestionnairePrivacyNotice
            notice={definition.copy.privacyNotice}
            href={definition.copy.privacyUrl}
          />
        </div>
      </section>
    </main>
  );
}
