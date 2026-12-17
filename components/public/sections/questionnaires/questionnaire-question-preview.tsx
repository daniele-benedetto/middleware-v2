import { homeFeatureVariantClasses } from "@/components/public/sections/home-feature/home-feature-variant";
import { i18n } from "@/lib/i18n/public";
import { cn } from "@/lib/utils";

import type { IssueHomeVariant } from "@/lib/server/modules/issues/schema";
import type { PublicQuestionnaireInviteQuestionDto } from "@/lib/server/modules/questionnaires/dto/invite";

const selectionMarkerClasses: Record<PublicQuestionnaireInviteQuestionDto["selection"], string> = {
  single: "rounded-full",
  multiple: "rounded-[2px]",
};

export function QuestionnaireQuestionPreview({
  question,
  variant,
}: {
  question: PublicQuestionnaireInviteQuestionDto;
  variant: IssueHomeVariant;
}) {
  const classes = homeFeatureVariantClasses[variant];

  return (
    <div className="flex w-full flex-col gap-6">
      <p className="line-clamp-4 font-heading text-[clamp(21px,2vw,28px)] leading-[1.1] font-extrabold tracking-[-0.02em] text-balance">
        {question.label}
      </p>
      <ul className="mt-auto grid gap-2">
        {question.options.map((option, index) => (
          <li
            key={`${index}-${option}`}
            className={cn(
              "flex items-center gap-3 border px-4 py-3 font-ui text-[14px] leading-tight md:text-[15px]",
              classes.border,
            )}
          >
            <span
              aria-hidden
              className={cn(
                "size-4 shrink-0 border-2 border-current transition-colors duration-(--motion-base)",
                selectionMarkerClasses[question.selection],
                index === 0 && classes.hoverSelect,
              )}
            />
            <span className="line-clamp-1">{option}</span>
          </li>
        ))}
      </ul>
      {question.moreOptionsCount > 0 ? (
        <p className="-mt-3 font-editorial text-[15px] italic opacity-80">
          {i18n.public.questionnaireInvite.moreOptions(question.moreOptionsCount)}
        </p>
      ) : null}
    </div>
  );
}
