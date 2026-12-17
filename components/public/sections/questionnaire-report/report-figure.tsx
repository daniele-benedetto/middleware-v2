import { cn } from "@/lib/utils";

import { ReportTooltipLayer } from "./report-tooltip-layer";

import type { ReactNode } from "react";

export type ReportLegendItem = { color: string; label: string; value?: string };

export function ReportLegend({ items }: { items: ReportLegendItem[] }) {
  return (
    <ul className="flex flex-wrap gap-x-6 gap-y-2 font-ui text-[14px] text-foreground sm:text-[15px]">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-2">
          <span
            aria-hidden
            className="size-3 shrink-0 rounded-[2px]"
            style={{ backgroundColor: item.color }}
          />
          {item.label}
          {item.value ? <strong className="font-black tabular-nums">{item.value}</strong> : null}
        </li>
      ))}
    </ul>
  );
}

export function ReportFigure({
  title,
  question,
  legend,
  note,
  children,
}: {
  title?: string;
  question?: string;
  legend?: ReportLegendItem[];
  note?: string;
  children: ReactNode;
}) {
  return (
    <figure className="w-full">
      {title || question ? (
        <header className="max-w-2xl">
          {title ? (
            <h3 className="font-heading text-[clamp(20px,1.9vw,26px)] leading-[1.12] font-black tracking-[-0.02em] text-balance text-foreground">
              {title}
            </h3>
          ) : null}
          {question ? (
            <p
              className={cn(
                "font-ui text-[14px] leading-snug text-muted sm:text-[15px]",
                title && "mt-2",
              )}
            >
              {question}
            </p>
          ) : null}
        </header>
      ) : null}
      {legend ? (
        <div className="mt-6">
          <ReportLegend items={legend} />
        </div>
      ) : null}
      <ReportTooltipLayer>
        <div className="mt-8">{children}</div>
      </ReportTooltipLayer>
      {note ? (
        <figcaption className="mt-6 max-w-xl font-ui text-[13px] leading-snug text-muted">
          {note}
        </figcaption>
      ) : null}
    </figure>
  );
}
