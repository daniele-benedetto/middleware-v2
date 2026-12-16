import { questionnaireColumnClass } from "@/components/public/questionnaires/questionnaire-ui";
import { Skeleton } from "@/components/ui/skeleton";
import { i18n } from "@/lib/i18n/public";
import { cn } from "@/lib/utils";

const blockClass = "rounded-none bg-(--surface-skeleton-muted) motion-reduce:animate-none";

export function QuestionnaireSkeletonBlock({ className }: { className?: string }) {
  return <Skeleton aria-hidden className={cn(blockClass, className)} />;
}

export function QuestionnaireActionsSkeleton() {
  return (
    <div className="mt-8" role="status" aria-busy="true">
      <span className="sr-only">{i18n.public.questionnaire.loading}</span>
      <QuestionnaireSkeletonBlock className="h-12 w-56" />
    </div>
  );
}

const paragraphLineWidths = ["w-full", "w-[94%]", "w-[97%]", "w-[62%]"];

export function QuestionnaireIntroSkeleton() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      role="status"
      aria-busy="true"
      className="flex flex-1 bg-background py-10 focus:outline-none sm:py-16"
    >
      <span className="sr-only">{i18n.public.questionnaire.loading}</span>
      <section className={questionnaireColumnClass} aria-hidden>
        <div className="flex max-w-[14ch] flex-col gap-3">
          <QuestionnaireSkeletonBlock className="h-[clamp(36px,8vw,64px)] w-full" />
          <QuestionnaireSkeletonBlock className="h-[clamp(36px,8vw,64px)] w-3/4" />
        </div>
        <QuestionnaireSkeletonBlock className="mt-8 h-3 w-48" />
        <div className="mt-6 flex max-w-[60ch] flex-col gap-3">
          {paragraphLineWidths.map((width) => (
            <QuestionnaireSkeletonBlock key={width} className={cn("h-4", width)} />
          ))}
        </div>
        <QuestionnaireSkeletonBlock className="mt-8 h-12 w-56" />
        <div className="mt-6 flex max-w-[60ch] flex-col gap-2">
          <QuestionnaireSkeletonBlock className="h-3 w-full" />
          <QuestionnaireSkeletonBlock className="h-3 w-2/3" />
        </div>
      </section>
    </main>
  );
}
