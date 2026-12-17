"use client";

import { ChevronLeft, ChevronRight, Menu, X } from "lucide-react";

import { i18n } from "@/lib/i18n/public";
import { cn } from "@/lib/utils";

type MapExplorerToolbarProps = {
  indexOpen: boolean;
  indexId: string;
  position: string;
  total: string;
  onToggleIndex: () => void;
  onPrevious: () => void;
  onNext: () => void;
  className?: string;
};

const stepButtonClassName =
  "flex size-11 items-center justify-center border border-foreground bg-background text-foreground transition-colors duration-(--motion-fast) hover:bg-surface-hover focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent";

export function MapExplorerToolbar({
  indexOpen,
  indexId,
  position,
  total,
  onToggleIndex,
  onPrevious,
  onNext,
  className,
}: MapExplorerToolbarProps) {
  const text = i18n.public.maps;
  const ToggleIcon = indexOpen ? X : Menu;

  return (
    <div
      className={cn(
        "flex min-h-16 shrink-0 items-center justify-between gap-4 bg-background pr-3 pl-4 sm:pr-4 sm:pl-6 lg:pr-6 lg:pl-12",
        className,
      )}
    >
      <button
        type="button"
        onClick={onToggleIndex}
        aria-expanded={indexOpen}
        aria-controls={indexId}
        className="flex min-h-11 items-center gap-3 font-ui text-[12px] font-extrabold tracking-[0.12em] text-foreground uppercase transition-colors duration-(--motion-fast) hover:text-accent focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <ToggleIcon aria-hidden="true" className="size-5" strokeWidth={2.5} />
        {indexOpen ? text.backToPlace : text.allPlaces}
      </button>
      <div className="flex items-center gap-4">
        <span className="font-ui text-[13px] font-bold text-muted tabular-nums">
          {text.placePosition(position, total)}
        </span>
        <div className="flex">
          <button
            type="button"
            onClick={onPrevious}
            aria-label={text.previousPlace}
            className={stepButtonClassName}
          >
            <ChevronLeft aria-hidden="true" className="size-5" strokeWidth={2.5} />
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label={text.nextPlace}
            className={cn(stepButtonClassName, "border-l-0")}
          >
            <ChevronRight aria-hidden="true" className="size-5" strokeWidth={2.5} />
          </button>
        </div>
      </div>
    </div>
  );
}
