"use client";

import { useRef, useState } from "react";

import type { PointerEvent, ReactNode } from "react";

type TooltipState = { lines: string[]; x: number; y: number } | null;

const TOOLTIP_OFFSET = 14;
const TOOLTIP_MAX_WIDTH = 260;

function readTooltipLines(target: EventTarget | null) {
  if (!(target instanceof Element)) return null;
  const source = target.closest<HTMLElement | SVGElement>("[data-tip]");
  const value = source?.getAttribute("data-tip");
  return value ? value.split("\n") : null;
}

export function ReportTooltipLayer({ children }: { children: ReactNode }) {
  const [tooltip, setTooltip] = useState<TooltipState>(null);
  const frame = useRef<number | null>(null);

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const lines = readTooltipLines(event.target);
    const { clientX, clientY } = event;
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      if (!lines) {
        setTooltip(null);
        return;
      }
      const x = Math.min(clientX + TOOLTIP_OFFSET, window.innerWidth - TOOLTIP_MAX_WIDTH - 8);
      setTooltip({ lines, x, y: clientY + TOOLTIP_OFFSET });
    });
  }

  return (
    <div onPointerMove={handlePointerMove} onPointerLeave={() => setTooltip(null)}>
      {children}
      {tooltip ? (
        <div
          role="presentation"
          className="pointer-events-none fixed z-50 max-w-65 bg-foreground px-3 py-2 font-ui text-[13px] leading-snug text-background"
          style={{ left: tooltip.x, top: tooltip.y }}
        >
          {tooltip.lines.map((line, index) => (
            <span key={line} className={index === 0 ? "block font-black" : "block"}>
              {line}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
