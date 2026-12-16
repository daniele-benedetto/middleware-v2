"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { Download, Eye, Trash2, X } from "lucide-react";
import { useState } from "react";

import {
  CmsConfirmDialog,
  CmsEmptyState,
  CmsErrorState,
  CmsPaginationFooter,
} from "@/components/cms/common";
import {
  CmsActionButton,
  CmsCheckbox,
  CmsDataTableShell,
  CmsFormField,
  CmsHeading,
  CmsSelect,
  CmsSurface,
  cmsTableClasses,
  cmsToast,
} from "@/components/cms/primitives";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { QuestionnaireDraftDetailDialog } from "@/features/cms/questionnaires/components/questionnaire-draft-detail-dialog";
import {
  QuestionnaireResponsesTableLoading,
  QuestionnaireSummaryLoading,
} from "@/features/cms/questionnaires/components/questionnaire-list-loading";
import { downloadCsvFile } from "@/features/cms/questionnaires/utils/download-csv";
import {
  DEFAULT_DRAFTS_FILTER,
  DRAFT_ACTIVITY_OPTIONS,
  describeDraftsFilter,
  getDraftMinStepOptions,
  isDraftsFilterActive,
  parseDraftActivity,
} from "@/features/cms/questionnaires/utils/draft-filters";
import { getDraftShare, getDraftStepRatio } from "@/features/cms/questionnaires/utils/draft-format";
import { formatResponseDateTime } from "@/features/cms/questionnaires/utils/response-format";
import { mapTrpcErrorToCmsUiMessage } from "@/lib/cms/trpc";
import { cmsMetaLabelClass } from "@/lib/cms/ui/variants";
import { i18n } from "@/lib/i18n";
import { formatDraftStepLabel } from "@/lib/questionnaires/draft-step-label";
import { trpc } from "@/lib/trpc/react";
import { cn } from "@/lib/utils";

import type { QuestionnaireDraftsFilter } from "@/lib/server/modules/questionnaires/schema/drafts";
import type { RouterOutputs } from "@/lib/trpc/types";

type QuestionnaireDetail = RouterOutputs["questionnaires"]["getById"];
type DraftsOverview = RouterOutputs["questionnaires"]["getDraftsOverview"];

const DRAFTS_DEFAULT_PAGE_SIZE = 20;
const text = i18n.cms.lists.questionnaires.responses.drafts;
const numberFormatter = new Intl.NumberFormat("it-IT");
const percentFormatter = new Intl.NumberFormat("it-IT", {
  style: "percent",
  maximumFractionDigits: 0,
});
const headCellRight = cn(cmsTableClasses.headerCell, "text-right");
const numericCell = cn(cmsTableClasses.bodyCellNumeric, "tabular-nums");

function useInvalidateDrafts(questionnaireId: string) {
  const utils = trpc.useUtils();
  return () =>
    Promise.all([
      utils.questionnaires.getDraftsOverview.invalidate({ questionnaireId }),
      utils.questionnaires.listDrafts.invalidate({ questionnaireId }),
    ]);
}

function reportDeleteError(error: unknown) {
  const mapped = mapTrpcErrorToCmsUiMessage(error);
  cmsToast.error(mapped.description ?? text.deleteFailed, mapped.title);
}

function DraftTotals({ overview }: { overview: DraftsOverview }) {
  const share = getDraftShare(overview.totalDraftCount, overview.responseCount);
  const totals = [
    {
      label: overview.filtered ? text.draftCountFiltered : text.draftCount,
      value: numberFormatter.format(overview.draftCount),
      note: overview.filtered
        ? text.draftCountOfTotal(numberFormatter.format(overview.totalDraftCount))
        : null,
    },
    {
      label: text.responseCount,
      value: numberFormatter.format(overview.responseCount),
      note: overview.filtered ? text.unfilteredNote : null,
    },
    {
      label: text.draftShare,
      value: share === null ? "—" : percentFormatter.format(share),
      note: overview.filtered ? text.unfilteredNote : null,
    },
  ];
  return (
    <CmsSurface spacing="none">
      <dl className="grid divide-foreground max-sm:divide-y sm:grid-cols-3 sm:divide-x">
        {totals.map((total) => (
          <div className="grid content-start gap-2 px-5 py-4" key={total.label}>
            <dt className="font-ui text-[10px] font-bold uppercase tracking-[.08em] text-muted-foreground">
              {total.label}
            </dt>
            <dd className="font-display text-[36px] leading-none font-black tracking-[-0.03em] text-foreground">
              {total.value}
            </dd>
            {total.note ? (
              <dd className="font-ui text-[11px] text-muted-foreground">{total.note}</dd>
            ) : null}
          </div>
        ))}
      </dl>
    </CmsSurface>
  );
}

function DraftFilters({
  filter,
  definition,
  onChange,
}: {
  filter: QuestionnaireDraftsFilter;
  definition: QuestionnaireDetail["definition"];
  onChange: (filter: QuestionnaireDraftsFilter) => void;
}) {
  const filterText = text.filters;
  return (
    <div className="flex flex-wrap items-end gap-3">
      <CmsFormField label={filterText.activity} htmlFor="drafts-filter-activity" className="w-56">
        <CmsSelect
          value={filter.activity}
          onValueChange={(value) => onChange({ ...filter, activity: parseDraftActivity(value) })}
          options={DRAFT_ACTIVITY_OPTIONS.map((option) => ({
            value: option,
            label: filterText.activityOptions[option],
          }))}
        />
      </CmsFormField>
      <CmsFormField label={filterText.minStep} htmlFor="drafts-filter-min-step" className="w-72">
        <CmsSelect
          value={String(filter.minStepIndex)}
          onValueChange={(value) => onChange({ ...filter, minStepIndex: Number(value) || 0 })}
          options={getDraftMinStepOptions(definition)}
        />
      </CmsFormField>
      <div className="pb-2">
        <CmsCheckbox
          label={filterText.answeredOnly}
          checked={filter.answeredOnly}
          onChange={(answeredOnly) => onChange({ ...filter, answeredOnly })}
        />
      </div>
      {isDraftsFilterActive(filter) ? (
        <CmsActionButton variant="ghost" size="xs" onClick={() => onChange(DEFAULT_DRAFTS_FILTER)}>
          <X aria-hidden />
          {filterText.clear}
        </CmsActionButton>
      ) : null}
    </div>
  );
}

function DraftDropOff({
  overview,
  definition,
}: {
  overview: DraftsOverview;
  definition: QuestionnaireDetail["definition"];
}) {
  return (
    <CmsSurface as="section" className="grid gap-4">
      <header className="grid gap-1">
        <CmsHeading size="section" className="text-[19px]!">
          {text.dropOffTitle}
        </CmsHeading>
        <p className="font-editorial text-[15px] text-muted-foreground">{text.dropOffCaption}</p>
      </header>
      <div className="cms-scroll max-h-120 overflow-auto border border-foreground">
        <Table
          className={cmsTableClasses.table}
          containerClassName={cmsTableClasses.tableContainer}
        >
          <TableCaption className="sr-only">{text.dropOffCaption}</TableCaption>
          <TableHeader>
            <TableRow className={cmsTableClasses.headerRow}>
              <TableHead className={cmsTableClasses.headerCell}>{text.dropOffStep}</TableHead>
              <TableHead className={headCellRight}>{text.dropOffReached}</TableHead>
              <TableHead className={headCellRight}>{text.dropOffStopped}</TableHead>
              <TableHead className={cmsTableClasses.headerCell}>
                <span className="sr-only">{text.dropOffStopped}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {overview.steps.map((step) => {
              const ratio = getDraftStepRatio(step.stoppedCount, overview.draftCount);
              return (
                <TableRow className={cmsTableClasses.bodyRow} key={step.stepIndex}>
                  <TableCell className={cmsTableClasses.bodyCellTitle}>
                    <span className="line-clamp-2 max-w-96 whitespace-normal">
                      {formatDraftStepLabel(definition, step.stepIndex)}
                    </span>
                  </TableCell>
                  <TableCell className={numericCell}>
                    {numberFormatter.format(step.reachedCount)}
                  </TableCell>
                  <TableCell className={numericCell}>
                    {numberFormatter.format(step.stoppedCount)}
                  </TableCell>
                  <TableCell className={cn(cmsTableClasses.bodyCellMeta, "w-48 min-w-32")}>
                    <span className="flex items-center gap-2">
                      <span className="block h-2 flex-1 bg-surface-hover" aria-hidden>
                        <span
                          className="block h-full bg-accent"
                          style={{ width: `${ratio * 100}%` }}
                        />
                      </span>
                      <span className="w-10 text-right tabular-nums">
                        {percentFormatter.format(ratio)}
                      </span>
                    </span>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </CmsSurface>
  );
}

function DraftsTable({
  questionnaire,
  filter,
  overview,
  page,
  onPageChange,
  onOpenDraft,
}: {
  questionnaire: QuestionnaireDetail;
  filter: QuestionnaireDraftsFilter;
  overview: DraftsOverview;
  page: number;
  onPageChange: (page: number) => void;
  onOpenDraft: (draftId: string) => void;
}) {
  const [pageSize, setPageSize] = useState(DRAFTS_DEFAULT_PAGE_SIZE);
  const query = trpc.questionnaires.listDrafts.useQuery(
    { questionnaireId: questionnaire.id, filter, page, pageSize },
    { placeholderData: keepPreviousData },
  );
  const exportQuery = trpc.questionnaires.exportDraftsCsv.useQuery(
    { questionnaireId: questionnaire.id, filter },
    { enabled: false },
  );
  const deleteDraft = trpc.questionnaires.deleteDraft.useMutation();
  const deleteMany = trpc.questionnaires.deleteDrafts.useMutation();
  const invalidate = useInvalidateDrafts(questionnaire.id);
  const pending = deleteDraft.isPending || deleteMany.isPending;
  const filtered = overview.filtered;

  const runDelete = async (id: string) => {
    try {
      await deleteDraft.mutateAsync({ id, questionnaireId: questionnaire.id });
      cmsToast.success(text.deleted);
      await invalidate();
    } catch (error) {
      reportDeleteError(error);
    }
  };
  const runDeleteMany = async () => {
    try {
      const result = await deleteMany.mutateAsync({ questionnaireId: questionnaire.id, filter });
      cmsToast.success(text.deletedAll(result.deletedCount));
      onPageChange(1);
      await invalidate();
    } catch (error) {
      reportDeleteError(error);
    }
  };
  const runExport = async () => {
    const result = await exportQuery.refetch();
    if (!result.data) {
      const error = result.error ? mapTrpcErrorToCmsUiMessage(result.error) : null;
      cmsToast.error(error?.description ?? text.exportFailed);
      return;
    }
    downloadCsvFile(result.data.filename, result.data.content);
  };

  if (query.isError) {
    const error = mapTrpcErrorToCmsUiMessage(query.error);
    return (
      <CmsErrorState
        title={error.title}
        description={error.description}
        onRetry={error.retryable ? () => void query.refetch() : undefined}
      />
    );
  }
  if (!query.data) return <QuestionnaireResponsesTableLoading />;

  const { items, pagination } = query.data;

  return (
    <CmsDataTableShell
      toolbar={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className={cmsMetaLabelClass}>{i18n.cms.common.totalRecords(pagination.total)}</div>
          <div className="flex flex-wrap gap-2">
            <CmsActionButton
              variant="outline"
              size="xs"
              isLoading={exportQuery.isFetching}
              disabled={overview.draftCount === 0}
              onClick={() => void runExport()}
            >
              <Download aria-hidden />
              {filtered ? text.exportCsvFiltered : text.exportCsv}
            </CmsActionButton>
            <CmsConfirmDialog
              triggerLabel={filtered ? text.deleteFiltered(overview.draftCount) : text.deleteAll}
              triggerIcon={<Trash2 aria-hidden />}
              triggerDisabled={pending || overview.draftCount === 0}
              title={filtered ? text.deleteFilteredTitle : text.deleteAllTitle}
              description={
                filtered
                  ? text.deleteFilteredDescription(
                      overview.draftCount,
                      overview.totalDraftCount,
                      describeDraftsFilter(filter, questionnaire.definition),
                    )
                  : text.deleteAllDescription(overview.draftCount)
              }
              tone="danger"
              onConfirm={runDeleteMany}
            />
          </div>
        </div>
      }
      table={
        items.length ? (
          <Table
            className={cn(cmsTableClasses.table, query.isPlaceholderData && "opacity-50")}
            containerClassName={cmsTableClasses.tableContainer}
            aria-busy={query.isPlaceholderData || undefined}
          >
            <TableHeader>
              <TableRow className={cmsTableClasses.headerRow}>
                <TableHead className={cmsTableClasses.headerCell}>
                  {text.table.lastSeenAt}
                </TableHead>
                <TableHead className={cmsTableClasses.headerCell}>{text.table.startedAt}</TableHead>
                <TableHead className={cmsTableClasses.headerCell}>
                  {text.table.furthestStep}
                </TableHead>
                <TableHead className={headCellRight}>{text.table.answered}</TableHead>
                <TableHead className={cmsTableClasses.headerCell}>{text.table.actions}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((draft) => (
                <TableRow className={cmsTableClasses.bodyRow} key={draft.id}>
                  <TableCell className={cn(cmsTableClasses.bodyCellMeta, "whitespace-nowrap")}>
                    {formatResponseDateTime(draft.lastSeenAt)}
                  </TableCell>
                  <TableCell className={cn(cmsTableClasses.bodyCellMeta, "whitespace-nowrap")}>
                    {formatResponseDateTime(draft.startedAt)}
                  </TableCell>
                  <TableCell className={cmsTableClasses.bodyCellTitle}>
                    <span className="line-clamp-2 max-w-72 whitespace-normal">
                      {formatDraftStepLabel(questionnaire.definition, draft.furthestStepIndex)}
                    </span>
                  </TableCell>
                  <TableCell className={numericCell}>
                    {text.answeredOf(draft.answeredCount, draft.totalCount)}
                  </TableCell>
                  <TableCell className={cmsTableClasses.bodyCellMeta}>
                    <div className="flex flex-wrap gap-2">
                      <CmsActionButton
                        variant="outline"
                        size="xs"
                        className={cmsTableClasses.rowActionButton}
                        onClick={() => onOpenDraft(draft.id)}
                      >
                        <Eye aria-hidden />
                        {text.details}
                      </CmsActionButton>
                      <CmsConfirmDialog
                        triggerLabel={text.delete}
                        triggerIcon={<Trash2 aria-hidden />}
                        triggerClassName={cmsTableClasses.rowDeleteActionButton}
                        triggerDisabled={pending}
                        title={text.deleteTitle}
                        description={text.deleteDescription}
                        tone="danger"
                        onConfirm={() => runDelete(draft.id)}
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="px-5 py-4">
            {filtered ? (
              <CmsEmptyState
                title={text.emptyFilteredTitle}
                description={text.emptyFilteredDescription}
              />
            ) : (
              <CmsEmptyState title={text.emptyTitle} description={text.emptyDescription} />
            )}
          </div>
        )
      }
      pagination={
        <CmsPaginationFooter
          currentPage={pagination.page}
          totalPages={Math.max(1, Math.ceil(pagination.total / pagination.pageSize))}
          pageSize={pagination.pageSize}
          onPageChange={onPageChange}
          onPageSizeChange={(nextPageSize) => {
            setPageSize(nextPageSize);
            onPageChange(1);
          }}
        />
      }
    />
  );
}

export function QuestionnaireDraftsPanel({
  questionnaire,
}: {
  questionnaire: QuestionnaireDetail;
}) {
  const [openDraftId, setOpenDraftId] = useState<string | null>(null);
  const [filter, setFilter] = useState<QuestionnaireDraftsFilter>(DEFAULT_DRAFTS_FILTER);
  const [page, setPage] = useState(1);
  const overview = trpc.questionnaires.getDraftsOverview.useQuery(
    { questionnaireId: questionnaire.id, filter },
    { placeholderData: keepPreviousData },
  );

  if (overview.isError) {
    const error = mapTrpcErrorToCmsUiMessage(overview.error);
    return (
      <CmsErrorState
        title={error.title}
        description={error.description}
        onRetry={error.retryable ? () => void overview.refetch() : undefined}
      />
    );
  }
  if (!overview.data) return <QuestionnaireSummaryLoading />;

  return (
    <div className="space-y-6 pb-6">
      <p className="max-w-[72ch] font-editorial text-[15px] text-body-text">{text.intro}</p>
      <DraftFilters
        filter={filter}
        definition={questionnaire.definition}
        onChange={(next) => {
          setFilter(next);
          setPage(1);
        }}
      />
      <div
        className={cn("space-y-6", overview.isPlaceholderData && "opacity-50")}
        aria-busy={overview.isPlaceholderData || undefined}
      >
        <DraftTotals overview={overview.data} />
        {overview.data.draftCount > 0 ? (
          <DraftDropOff overview={overview.data} definition={questionnaire.definition} />
        ) : null}
      </div>
      <section className="flex min-h-96 flex-col" aria-label={text.listTitle}>
        <DraftsTable
          questionnaire={questionnaire}
          filter={filter}
          overview={overview.data}
          page={page}
          onPageChange={setPage}
          onOpenDraft={setOpenDraftId}
        />
      </section>
      <QuestionnaireDraftDetailDialog
        questionnaireId={questionnaire.id}
        draftId={openDraftId}
        onClose={() => setOpenDraftId(null)}
      />
    </div>
  );
}
