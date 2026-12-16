"use client";

import { X } from "lucide-react";

import { CmsErrorState } from "@/components/cms/common";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  QuestionnaireAnswersList,
  ResponseAnswersLoading,
} from "@/features/cms/questionnaires/components/questionnaire-response-detail-dialog";
import { formatResponseDateTime } from "@/features/cms/questionnaires/utils/response-format";
import { mapTrpcErrorToCmsUiMessage } from "@/lib/cms/trpc";
import { i18n } from "@/lib/i18n";
import { trpc } from "@/lib/trpc/react";

const text = i18n.cms.lists.questionnaires.responses.drafts;

export function QuestionnaireDraftDetailDialog({
  questionnaireId,
  draftId,
  onClose,
}: {
  questionnaireId: string;
  draftId: string | null;
  onClose: () => void;
}) {
  const query = trpc.questionnaires.getDraftById.useQuery(
    { id: draftId ?? "", questionnaireId },
    { enabled: draftId !== null, staleTime: 30_000 },
  );
  const error = query.isError ? mapTrpcErrorToCmsUiMessage(query.error) : null;
  const detail = query.data;

  return (
    <Dialog
      open={draftId !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-[calc(100vw-2rem)] flex-col gap-0 rounded-[8px] border border-foreground bg-background p-0 sm:max-w-2xl!"
      >
        <div className="shrink-0 border-b-2 border-foreground px-6 py-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <DialogTitle className="font-display text-[20px] font-black tracking-[-0.02em]">
                {text.detailTitle}
              </DialogTitle>
              <DialogDescription className="mt-2 font-editorial text-[15px]">
                {detail
                  ? text.detailDescription(
                      formatResponseDateTime(detail.startedAt),
                      formatResponseDateTime(detail.lastSeenAt),
                    )
                  : ""}
              </DialogDescription>
              <p className="mt-1 font-ui text-[10px] font-bold uppercase tracking-[.08em] text-muted-foreground">
                {text.detailNote}
              </p>
            </div>
            <DialogClose className="inline-flex size-8 items-center justify-center rounded-[6px] border border-foreground hover:bg-surface-hover">
              <X className="size-3.5" aria-hidden />
              <span className="sr-only">{i18n.cms.common.close}</span>
            </DialogClose>
          </div>
        </div>
        <div className="cms-scroll min-h-0 flex-1 overflow-y-auto px-6 py-5">
          {error ? (
            <CmsErrorState
              title={error.title}
              description={error.description}
              onRetry={error.retryable ? () => void query.refetch() : undefined}
            />
          ) : detail ? (
            <QuestionnaireAnswersList definition={detail.definition} answers={detail.answers} />
          ) : (
            <ResponseAnswersLoading />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
