"use client";

import { X } from "lucide-react";

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { i18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import type { ReactNode } from "react";

type ReportDialogFrameProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  footer: ReactNode;
  children: ReactNode;
  className?: string;
};

export function ReportDialogFrame({
  open,
  onOpenChange,
  title,
  description,
  footer,
  children,
  className,
}: ReportDialogFrameProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className={cn(
          "flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-[calc(100vw-2rem)] flex-col gap-0 rounded-[8px] border border-foreground bg-background p-0",
          className,
        )}
      >
        <div className="shrink-0 border-b-2 border-foreground px-6 py-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <DialogTitle className="font-display text-[20px] font-black tracking-[-0.02em]">
                {title}
              </DialogTitle>
              <DialogDescription className="mt-2 font-editorial text-[15px]">
                {description}
              </DialogDescription>
            </div>
            <DialogClose className="inline-flex size-8 items-center justify-center rounded-[6px] border border-foreground hover:bg-surface-hover">
              <X className="size-3.5" aria-hidden />
              <span className="sr-only">{i18n.cms.common.close}</span>
            </DialogClose>
          </div>
        </div>
        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t-2 border-foreground px-6 py-3">
          {footer}
        </div>
      </DialogContent>
    </Dialog>
  );
}
