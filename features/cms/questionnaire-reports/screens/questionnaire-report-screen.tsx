"use client";

import { ArrowLeft, Eye, ExternalLink, Plus, Save, Send, Trash2, Undo2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { CmsConfirmDialog, CmsErrorState } from "@/components/cms/common";
import {
  CmsActionButton,
  CmsFormField,
  CmsMetaText,
  CmsPageHeader,
  CmsRichTextEditor,
  CmsSelect,
  CmsStyledTitleEditor,
  CmsTextarea,
  CmsTextInput,
  cmsToast,
  createStyledTitleValue,
  getStyledTitlePlainText,
  hasStyledTitleFormatting,
} from "@/components/cms/primitives";
import { useQuestionnaireReportBlocks } from "@/features/cms/questionnaire-reports/editor/use-questionnaire-report-blocks";
import { CmsQuestionnaireFormLoading } from "@/features/cms/questionnaires/components/questionnaire-form-loading";
import { mapCrudDomainError, validateFormInput } from "@/features/cms/shared/forms";
import { cmsCrudRoutes } from "@/lib/cms/crud-routes";
import { mapTrpcErrorToCmsUiMessage } from "@/lib/cms/trpc";
import { i18n } from "@/lib/i18n";
import { formatIssueMonthYearLong } from "@/lib/public/format/issue";
import { getQuestionnaireReportHref } from "@/lib/questionnaire-reports/href";
import { saveQuestionnaireReportInputSchema } from "@/lib/server/modules/questionnaire-reports/schema";
import { trpc } from "@/lib/trpc/react";

import type { QuestionnaireKeyFigure } from "@/lib/questionnaire-reports/figure-spec";
import type { QuestionnaireReportEditorDto } from "@/lib/server/modules/questionnaire-reports/dto";
import type { QuestionnaireHomeVariant } from "@/lib/server/modules/questionnaires/schema";

const MAX_KEY_FIGURES = 3;
const EMPTY_DOC = { type: "doc", content: [{ type: "paragraph" }] };
const HOME_VARIANTS: QuestionnaireHomeVariant[] = ["black", "red", "default"];

type ReportEditorData = QuestionnaireReportEditorDto;

function KeyFiguresEditor({
  value,
  disabled,
  onChange,
}: {
  value: QuestionnaireKeyFigure[];
  disabled: boolean;
  onChange: (value: QuestionnaireKeyFigure[]) => void;
}) {
  const text = i18n.cms.questionnaireReports;
  const update = (index: number, patch: Partial<QuestionnaireKeyFigure>) =>
    onChange(value.map((item, current) => (current === index ? { ...item, ...patch } : item)));

  return (
    <div className="space-y-3">
      {value.map((item, index) => (
        <div
          key={index}
          className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 border border-foreground p-3"
        >
          <CmsTextInput
            aria-label={text.keyFigureValue}
            placeholder={text.keyFigureValue}
            value={item.value}
            maxLength={24}
            disabled={disabled}
            onChange={(event) => update(index, { value: event.target.value })}
          />
          <CmsActionButton
            type="button"
            size="xs"
            variant="ghost"
            disabled={disabled}
            aria-label={text.removeKeyFigure}
            onClick={() => onChange(value.filter((_, current) => current !== index))}
          >
            <Trash2 aria-hidden />
          </CmsActionButton>
          <CmsTextInput
            aria-label={text.keyFigureLabel}
            className="col-span-2"
            placeholder={text.keyFigureLabel}
            value={item.label}
            maxLength={140}
            disabled={disabled}
            onChange={(event) => update(index, { label: event.target.value })}
          />
        </div>
      ))}
      {value.length < MAX_KEY_FIGURES ? (
        <CmsActionButton
          type="button"
          variant="outline"
          size="xs"
          disabled={disabled}
          onClick={() => onChange([...value, { value: "", label: "" }])}
        >
          <Plus aria-hidden />
          {text.addKeyFigure}
        </CmsActionButton>
      ) : null}
    </div>
  );
}

function ReportStatusPanel({ data }: { data: ReportEditorData }) {
  const text = i18n.cms.questionnaireReports;
  const status = data.report?.status ?? "DRAFT";
  const labels = {
    DRAFT: text.statusDraft,
    PUBLISHED: text.statusPublished,
    ARCHIVED: text.statusArchived,
  };

  return (
    <div className="space-y-2 border border-foreground p-4">
      <CmsMetaText variant="category">{text.status}</CmsMetaText>
      <p className="font-ui text-[15px] font-black uppercase">{labels[status]}</p>
      {data.report?.publishedAt ? (
        <CmsMetaText>
          {text.publishedAt(formatIssueMonthYearLong(data.report.publishedAt))}
        </CmsMetaText>
      ) : null}
      {data.questionnaire.status !== "CLOSED" ? (
        <CmsMetaText className="text-accent">{text.publishRequiresClosed}</CmsMetaText>
      ) : null}
    </div>
  );
}

function ReportForm({ data }: { data: ReportEditorData }) {
  const text = i18n.cms.questionnaireReports;
  const router = useRouter();
  const utils = trpc.useUtils();
  const questionnaireId = data.questionnaire.id;
  const report = data.report;
  const [titleStyled, setTitleStyled] = useState(() =>
    createStyledTitleValue(report?.title ?? "", report?.titleStyled),
  );
  const [lede, setLede] = useState(report?.lede ?? "");
  const [keyFigures, setKeyFigures] = useState<QuestionnaireKeyFigure[]>(report?.keyFigures ?? []);
  const [homeVariant, setHomeVariant] = useState<QuestionnaireHomeVariant>(
    report?.homeVariant ?? "black",
  );
  const [contentRich, setContentRich] = useState<unknown>(report?.contentRich ?? EMPTY_DOC);
  const { customBlocks, dialogs } = useQuestionnaireReportBlocks(questionnaireId);

  const save = trpc.questionnaireReports.save.useMutation();
  const publish = trpc.questionnaireReports.publish.useMutation();
  const unpublish = trpc.questionnaireReports.unpublish.useMutation();
  const remove = trpc.questionnaireReports.delete.useMutation();
  const busy = save.isPending || publish.isPending || unpublish.isPending || remove.isPending;
  const isPublished = report?.status === "PUBLISHED";
  const canPublish = Boolean(report) && data.questionnaire.status === "CLOSED" && !isPublished;

  const refresh = () => utils.questionnaireReports.getEditor.invalidate({ questionnaireId });
  const run = async (action: () => Promise<unknown>, message: string) => {
    try {
      await action();
      await refresh();
      cmsToast.success(message);
    } catch (error) {
      const mapped = mapCrudDomainError(error, "questionnaires");
      cmsToast.error(mapped.description, mapped.title);
    }
  };

  const onSave = () =>
    run(async () => {
      const result = validateFormInput(
        saveQuestionnaireReportInputSchema,
        {
          title: getStyledTitlePlainText(titleStyled),
          titleStyled: hasStyledTitleFormatting(titleStyled) ? titleStyled : null,
          lede: lede.trim() || null,
          contentRich,
          keyFigures: keyFigures.filter((item) => item.value.trim() && item.label.trim()),
          homeVariant,
        },
        { title: text.title, lede: text.lede, keyFigures: text.keyFigures },
      );
      if (!result.ok) throw new Error(result.message);
      await save.mutateAsync({ questionnaireId, data: result.value });
    }, text.saved);

  return (
    <form
      className="flex min-h-0 flex-1 flex-col overflow-hidden"
      onSubmit={(event) => {
        event.preventDefault();
        void onSave();
      }}
    >
      <CmsPageHeader
        title={text.pageTitle}
        actions={
          <div className="flex flex-wrap gap-2">
            <CmsActionButton
              type="button"
              variant="outline"
              onClick={() => router.push(cmsCrudRoutes.questionnaires.edit(questionnaireId))}
              disabled={busy}
            >
              <ArrowLeft aria-hidden />
              {text.backToQuestionnaire}
            </CmsActionButton>
            {report ? (
              <CmsActionButton
                type="button"
                variant="outline"
                onClick={() =>
                  window.open(cmsCrudRoutes.questionnaires.reportPreview(questionnaireId), "_blank")
                }
              >
                <Eye aria-hidden />
                {text.preview}
              </CmsActionButton>
            ) : null}
            {isPublished ? (
              <CmsActionButton
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  void run(() => unpublish.mutateAsync({ questionnaireId }), text.unpublished)
                }
              >
                <Undo2 aria-hidden />
                {text.unpublish}
              </CmsActionButton>
            ) : (
              <CmsActionButton
                type="button"
                variant="outline"
                disabled={busy || !canPublish}
                onClick={() =>
                  void run(() => publish.mutateAsync({ questionnaireId }), text.published)
                }
              >
                <Send aria-hidden />
                {text.publish}
              </CmsActionButton>
            )}
            <CmsActionButton type="submit" isLoading={save.isPending} disabled={busy}>
              <Save aria-hidden />
              {i18n.cms.forms.save}
            </CmsActionButton>
          </div>
        }
      />
      <div className="grid min-h-0 flex-1 gap-6 overflow-hidden lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="cms-scroll flex min-h-0 min-w-0 flex-col gap-6 overflow-y-auto pb-6">
          <CmsMetaText>{text.pageDescription(data.questionnaire.title)}</CmsMetaText>
          <CmsFormField label={text.title} htmlFor="report-title" hint={text.titleHint} required>
            <CmsStyledTitleEditor
              id="report-title"
              value={titleStyled}
              onChange={setTitleStyled}
              placeholder={text.title}
              accentLabel={i18n.cms.forms.resources.questionnaires.titleStyledAccentAction}
              lineBreakLabel={i18n.cms.forms.resources.questionnaires.titleStyledLineBreakAction}
              ariaLabel={text.title}
            />
          </CmsFormField>
          <CmsFormField label={text.lede} htmlFor="report-lede" hint={text.ledeHint}>
            <CmsTextarea
              id="report-lede"
              rows={3}
              maxLength={600}
              value={lede}
              disabled={busy}
              onChange={(event) => setLede(event.target.value)}
            />
          </CmsFormField>
          <CmsFormField label={text.content} htmlFor="report-content" hint={text.contentHint}>
            <CmsRichTextEditor
              value={contentRich}
              onChange={setContentRich}
              disabled={busy}
              ariaLabel={text.content}
              enableNotes
              allowImages={false}
              allowCodeBlock={false}
              customBlocks={customBlocks}
              className="min-h-[32rem]"
            />
          </CmsFormField>
        </div>
        <aside className="cms-scroll flex min-h-0 min-w-0 flex-col gap-6 overflow-y-auto pb-6 lg:border-l lg:border-foreground lg:pl-6">
          <ReportStatusPanel data={data} />
          {isPublished ? (
            <Link
              href={getQuestionnaireReportHref(data.questionnaire.slug)}
              target="_blank"
              className="inline-flex items-center gap-2 font-ui text-[11px] font-bold uppercase tracking-[0.08em] underline underline-offset-2"
            >
              <ExternalLink className="size-3.5" aria-hidden />
              {text.viewPublic}
            </Link>
          ) : null}
          <CmsFormField
            label={text.keyFigures}
            htmlFor="report-key-figures"
            hint={text.keyFiguresHint}
          >
            <KeyFiguresEditor value={keyFigures} disabled={busy} onChange={setKeyFigures} />
          </CmsFormField>
          <CmsFormField label={text.homeVariant} htmlFor="report-home-variant">
            <CmsSelect
              value={homeVariant}
              disabled={busy}
              options={HOME_VARIANTS.map((variant) => ({
                value: variant,
                label:
                  i18n.cms.forms.resources.questionnaires[
                    variant === "black"
                      ? "homeVariantBlack"
                      : variant === "red"
                        ? "homeVariantRed"
                        : "homeVariantDefault"
                  ],
              }))}
              onValueChange={(value) => setHomeVariant(value as QuestionnaireHomeVariant)}
            />
          </CmsFormField>
          {report ? (
            <CmsConfirmDialog
              triggerLabel={text.delete}
              triggerIcon={<Trash2 aria-hidden />}
              triggerDisabled={busy}
              title={text.delete}
              description={text.deleteConfirm}
              tone="danger"
              onConfirm={() =>
                run(async () => {
                  await remove.mutateAsync({ questionnaireId });
                  router.push(cmsCrudRoutes.questionnaires.edit(questionnaireId));
                }, text.deleted)
              }
            />
          ) : null}
        </aside>
      </div>
      {dialogs}
    </form>
  );
}

export function CmsQuestionnaireReportScreen({ questionnaireId }: { questionnaireId: string }) {
  const query = trpc.questionnaireReports.getEditor.useQuery({ questionnaireId });

  if (query.error) {
    const error = mapTrpcErrorToCmsUiMessage(query.error);
    return (
      <CmsErrorState
        title={error.title}
        description={error.description}
        onRetry={() => void query.refetch()}
      />
    );
  }
  if (!query.data) return <CmsQuestionnaireFormLoading />;
  return <ReportForm key={query.data.report?.id ?? "new"} data={query.data} />;
}
