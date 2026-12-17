"use client";

import { Trash2 } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";

import {
  CmsActionButton,
  CmsCheckbox,
  CmsFormField,
  CmsMetaText,
  CmsSelect,
  CmsTextarea,
  CmsTextInput,
} from "@/components/cms/primitives";
import { QuestionnaireReportFigure } from "@/components/public/sections/questionnaire-report/questionnaire-report-figure";
import { i18n } from "@/lib/i18n";
import {
  listQuestionnaireFigureCharts,
  listQuestionnaireFigureSecondFieldTypes,
  requiresQuestionnaireFigureSecondField,
} from "@/lib/questionnaire-reports/chart-compatibility";
import {
  questionnaireFigureSpecSchema,
  type QuestionnaireFigureChart,
  type QuestionnaireFigureSpec,
} from "@/lib/questionnaire-reports/figure-spec";
import { trpc } from "@/lib/trpc/react";

import { ReportDialogFrame } from "./report-dialog-frame";

import type { QuestionnaireFigureFieldDto } from "@/lib/server/modules/questionnaire-reports/dto";

type FigureDialogProps = {
  questionnaireId: string;
  open: boolean;
  initialSpec: QuestionnaireFigureSpec | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (spec: QuestionnaireFigureSpec) => void;
  onRemove?: () => void;
};

const HIGHLIGHT_CHARTS = new Set<QuestionnaireFigureChart>([
  "rankedBars",
  "columns",
  "segmentedBar",
  "waffle",
]);
const CATEGORY_CHARTS = new Set<QuestionnaireFigureChart>([
  ...HIGHLIGHT_CHARTS,
  "diverging",
  "dumbbell",
  "heatmap",
]);
const AXIS_LABEL_CHARTS = new Set<QuestionnaireFigureChart>(["scatter", "mirrorHistogram"]);
const UNIT_CHARTS = new Set<QuestionnaireFigureChart>(["histogram", "scatter", "mirrorHistogram"]);
const MAX_GROUPS = 2;

function createSpec(field: QuestionnaireFigureFieldDto, figureId: string): QuestionnaireFigureSpec {
  return questionnaireFigureSpecSchema.parse({
    version: 1,
    figureId,
    chart: listQuestionnaireFigureCharts(field.type)[0],
    fieldId: field.id,
    note: field.suggestedNote,
  });
}

function changeChart(spec: QuestionnaireFigureSpec, chart: QuestionnaireFigureChart) {
  return {
    ...spec,
    chart,
    secondFieldId: requiresQuestionnaireFigureSecondField(chart) ? spec.secondFieldId : null,
    groupOptionIds: chart === "dumbbell" ? spec.groupOptionIds : [],
    neutralOptionId: chart === "diverging" ? spec.neutralOptionId : null,
  };
}

function toggleId(ids: string[], id: string, checked: boolean, limit?: number) {
  if (!checked) return ids.filter((current) => current !== id);
  if (ids.includes(id)) return ids;
  const next = [...ids, id];
  return limit ? next.slice(-limit) : next;
}

function withoutCopy(spec: QuestionnaireFigureSpec) {
  return { ...spec, kicker: "", title: "", note: "", xLabel: "", yLabel: "", unit: "" };
}

function formatFieldLabel(field: QuestionnaireFigureFieldDto) {
  return field.stepTitle ? `${field.label} (${field.stepTitle})` : field.label;
}

function OptionChecklist({
  label,
  hint,
  options,
  selected,
  limit,
  onChange,
}: {
  label: string;
  hint?: string;
  options: QuestionnaireFigureFieldDto["options"];
  selected: string[];
  limit?: number;
  onChange: (ids: string[]) => void;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="font-ui text-[11px] font-bold uppercase tracking-[0.08em]">{label}</legend>
      {hint ? <CmsMetaText>{hint}</CmsMetaText> : null}
      <div className="grid gap-1.5">
        {options.map((option) => (
          <CmsCheckbox
            key={option.id}
            compact
            label={option.label}
            checked={selected.includes(option.id)}
            onChange={(checked) => onChange(toggleId(selected, option.id, checked, limit))}
          />
        ))}
      </div>
    </fieldset>
  );
}

function FigurePreview({
  questionnaireId,
  spec,
}: {
  questionnaireId: string;
  spec: QuestionnaireFigureSpec | null;
}) {
  const text = i18n.cms.questionnaireReports.figureDialog;
  const dataSpec = useDeferredValue(spec ? withoutCopy(spec) : null);
  const preview = trpc.questionnaireReports.previewFigure.useQuery(
    { questionnaireId, spec: dataSpec as QuestionnaireFigureSpec },
    { enabled: Boolean(dataSpec), placeholderData: (previous) => previous },
  );

  if (!spec) return <CmsMetaText>{text.previewEmpty}</CmsMetaText>;
  if (!preview.data) return <CmsMetaText>{text.previewLoading}</CmsMetaText>;

  return (
    <div className="bg-background font-heading text-foreground">
      <QuestionnaireReportFigure figure={{ ...preview.data, spec }} showUnavailable />
    </div>
  );
}

function FigureSettings({
  spec,
  field,
  fields,
  onChange,
}: {
  spec: QuestionnaireFigureSpec;
  field: QuestionnaireFigureFieldDto;
  fields: QuestionnaireFigureFieldDto[];
  onChange: (spec: QuestionnaireFigureSpec) => void;
}) {
  const text = i18n.cms.questionnaireReports;
  const dialogText = text.figureDialog;
  const secondFieldTypes = listQuestionnaireFigureSecondFieldTypes(spec.chart);
  const secondFields = fields.filter(
    (candidate) =>
      candidate.id !== field.id && (secondFieldTypes as string[]).includes(candidate.type),
  );
  const secondField = fields.find((candidate) => candidate.id === spec.secondFieldId) ?? null;
  const update = (patch: Partial<QuestionnaireFigureSpec>) => onChange({ ...spec, ...patch });

  return (
    <>
      <CmsFormField label={dialogText.chart} htmlFor="figure-chart" required>
        <CmsSelect
          value={spec.chart}
          options={listQuestionnaireFigureCharts(field.type).map((chart) => ({
            value: chart,
            label: text.charts[chart],
          }))}
          onValueChange={(chart) => onChange(changeChart(spec, chart as QuestionnaireFigureChart))}
        />
      </CmsFormField>

      {requiresQuestionnaireFigureSecondField(spec.chart) ? (
        <CmsFormField
          label={dialogText.secondField}
          htmlFor="figure-second-field"
          hint={dialogText.secondFieldHint}
          required
        >
          <CmsSelect
            value={spec.secondFieldId ?? ""}
            placeholder={dialogText.secondFieldPlaceholder}
            options={secondFields.map((candidate) => ({
              value: candidate.id,
              label: formatFieldLabel(candidate),
            }))}
            onValueChange={(secondFieldId) =>
              update({ secondFieldId: secondFieldId || null, groupOptionIds: [] })
            }
          />
        </CmsFormField>
      ) : null}

      {spec.chart === "dumbbell" && secondField ? (
        <OptionChecklist
          label={dialogText.groups}
          hint={dialogText.groupsHint}
          options={secondField.options}
          selected={spec.groupOptionIds}
          limit={MAX_GROUPS}
          onChange={(groupOptionIds) => update({ groupOptionIds })}
        />
      ) : null}

      {spec.chart === "diverging" && field.options.length > 0 ? (
        <CmsFormField
          label={dialogText.neutralOption}
          htmlFor="figure-neutral"
          hint={dialogText.neutralOptionHint}
        >
          <CmsSelect
            value={spec.neutralOptionId ?? "auto"}
            options={[
              { value: "auto", label: dialogText.neutralAuto },
              ...field.options.map((option) => ({ value: option.id, label: option.label })),
            ]}
            onValueChange={(value) => update({ neutralOptionId: value === "auto" ? null : value })}
          />
        </CmsFormField>
      ) : null}

      {CATEGORY_CHARTS.has(spec.chart) && field.options.length > 0 ? (
        <OptionChecklist
          label={dialogText.excluded}
          hint={dialogText.excludedHint}
          options={field.options}
          selected={spec.excludedOptionIds}
          onChange={(excludedOptionIds) => update({ excludedOptionIds })}
        />
      ) : null}

      {HIGHLIGHT_CHARTS.has(spec.chart) && field.options.length > 0 ? (
        <OptionChecklist
          label={dialogText.highlighted}
          options={field.options.filter((option) => !spec.excludedOptionIds.includes(option.id))}
          selected={spec.highlightedOptionIds}
          onChange={(highlightedOptionIds) => update({ highlightedOptionIds })}
        />
      ) : null}

      <CmsFormField label={dialogText.kicker} htmlFor="figure-kicker">
        <CmsTextInput
          id="figure-kicker"
          value={spec.kicker}
          maxLength={80}
          onChange={(event) => update({ kicker: event.target.value })}
        />
      </CmsFormField>
      <CmsFormField
        label={dialogText.figureTitle}
        htmlFor="figure-title"
        hint={dialogText.figureTitleHint}
      >
        <CmsTextarea
          id="figure-title"
          rows={2}
          value={spec.title}
          maxLength={200}
          onChange={(event) => update({ title: event.target.value })}
        />
      </CmsFormField>
      <CmsFormField label={dialogText.note} htmlFor="figure-note" hint={dialogText.noteHint}>
        <CmsTextarea
          id="figure-note"
          rows={2}
          value={spec.note}
          maxLength={300}
          onChange={(event) => update({ note: event.target.value })}
        />
      </CmsFormField>

      {AXIS_LABEL_CHARTS.has(spec.chart) ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <CmsFormField label={dialogText.xLabel} htmlFor="figure-x-label">
            <CmsTextInput
              id="figure-x-label"
              value={spec.xLabel}
              maxLength={60}
              onChange={(event) => update({ xLabel: event.target.value })}
            />
          </CmsFormField>
          <CmsFormField label={dialogText.yLabel} htmlFor="figure-y-label">
            <CmsTextInput
              id="figure-y-label"
              value={spec.yLabel}
              maxLength={60}
              onChange={(event) => update({ yLabel: event.target.value })}
            />
          </CmsFormField>
        </div>
      ) : null}
      {UNIT_CHARTS.has(spec.chart) ? (
        <CmsFormField label={dialogText.unit} htmlFor="figure-unit">
          <CmsTextInput
            id="figure-unit"
            value={spec.unit}
            maxLength={12}
            onChange={(event) => update({ unit: event.target.value })}
          />
        </CmsFormField>
      ) : null}

      <CmsFormField label={dialogText.width} htmlFor="figure-width">
        <CmsSelect
          value={spec.width}
          options={[
            { value: "wide", label: dialogText.widthWide },
            { value: "text", label: dialogText.widthText },
          ]}
          onValueChange={(width) => update({ width: width === "text" ? "text" : "wide" })}
        />
      </CmsFormField>
    </>
  );
}

export function FigureDialog({
  questionnaireId,
  open,
  initialSpec,
  onOpenChange,
  onSubmit,
  onRemove,
}: FigureDialogProps) {
  const text = i18n.cms.questionnaireReports;
  const dialogText = text.figureDialog;
  const [spec, setSpec] = useState<QuestionnaireFigureSpec | null>(initialSpec);
  const [figureId] = useState(() => initialSpec?.figureId ?? crypto.randomUUID());
  const fieldsQuery = trpc.questionnaireReports.listFigureFields.useQuery({ questionnaireId });
  const fields = useMemo(() => fieldsQuery.data ?? [], [fieldsQuery.data]);
  const field = fields.find((candidate) => candidate.id === spec?.fieldId) ?? null;
  const parsed = spec ? questionnaireFigureSpecSchema.safeParse(spec) : null;

  return (
    <ReportDialogFrame
      open={open}
      onOpenChange={onOpenChange}
      className="sm:max-w-[min(1240px,calc(100vw-2rem))]!"
      title={initialSpec ? dialogText.editTitle : dialogText.createTitle}
      description={dialogText.description}
      footer={
        <>
          {onRemove ? (
            <CmsActionButton type="button" variant="outline" onClick={onRemove}>
              <Trash2 aria-hidden />
              {dialogText.remove}
            </CmsActionButton>
          ) : (
            <span />
          )}
          <CmsActionButton
            type="button"
            disabled={!parsed?.success}
            onClick={() => {
              if (parsed?.success) onSubmit(parsed.data);
            }}
          >
            {initialSpec ? dialogText.save : dialogText.insert}
          </CmsActionButton>
        </>
      }
    >
      <div className="grid min-h-0 flex-1 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <div className="cms-scroll min-h-0 space-y-4 overflow-y-auto border-foreground px-6 py-5 lg:border-r">
          <CmsFormField label={dialogText.field} htmlFor="figure-field" required>
            <CmsSelect
              value={spec?.fieldId ?? ""}
              placeholder={dialogText.fieldPlaceholder}
              disabled={fields.length === 0}
              options={fields.map((candidate) => ({
                value: candidate.id,
                label: formatFieldLabel(candidate),
              }))}
              onValueChange={(fieldId) => {
                const next = fields.find((candidate) => candidate.id === fieldId);
                if (next) setSpec(createSpec(next, figureId));
              }}
            />
          </CmsFormField>
          {spec && field ? (
            <FigureSettings spec={spec} field={field} fields={fields} onChange={setSpec} />
          ) : null}
        </div>
        <div className="cms-scroll min-h-0 overflow-y-auto bg-background px-6 py-6">
          <CmsMetaText variant="category">{dialogText.preview}</CmsMetaText>
          <div className="mt-4">
            <FigurePreview questionnaireId={questionnaireId} spec={spec} />
          </div>
        </div>
      </div>
    </ReportDialogFrame>
  );
}
