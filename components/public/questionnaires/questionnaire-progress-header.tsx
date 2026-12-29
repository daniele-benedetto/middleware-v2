import { questionnaireColumnClass } from "@/components/public/questionnaires/questionnaire-ui";
import { cn } from "@/lib/utils";

export function QuestionnaireProgressHeader({
  label,
  position,
  completedSections,
  totalSections,
}: {
  label: string;
  position: string;
  completedSections: number;
  totalSections: number;
}) {
  const percentage = totalSections > 0 ? (completedSections / totalSections) * 100 : 0;

  return (
    <header className="sticky top-0 z-40 bg-background">
      <div className={cn(questionnaireColumnClass, "pt-3 pb-4 sm:pt-4")}>
        <p className="flex h-7 items-center truncate font-heading text-[15px] leading-none font-extrabold tracking-[-0.01em] text-foreground">
          {position}
        </p>
        <div
          aria-label={label || position}
          aria-valuemax={Math.max(totalSections, 1)}
          aria-valuemin={0}
          aria-valuenow={completedSections}
          aria-valuetext={position}
          className="mt-2 h-1 bg-foreground/15"
          role="progressbar"
        >
          <div
            className="h-full bg-accent transition-[width] duration-(--motion-base) ease-(--easing-standard)"
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>
      <div className="border-b border-foreground/15" />
    </header>
  );
}
