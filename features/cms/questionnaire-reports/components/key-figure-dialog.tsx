"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";

import { CmsActionButton, CmsFormField, CmsTextInput } from "@/components/cms/primitives";
import { i18n } from "@/lib/i18n";
import {
  parseQuestionnaireKeyFigure,
  type QuestionnaireKeyFigure,
} from "@/lib/questionnaire-reports/figure-spec";

import { ReportDialogFrame } from "./report-dialog-frame";

type KeyFigureDialogProps = {
  open: boolean;
  initialValue: QuestionnaireKeyFigure | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (value: QuestionnaireKeyFigure) => void;
  onRemove?: () => void;
};

export function KeyFigureDialog({
  open,
  initialValue,
  onOpenChange,
  onSubmit,
  onRemove,
}: KeyFigureDialogProps) {
  const text = i18n.cms.questionnaireReports;
  const [value, setValue] = useState(initialValue?.value ?? "");
  const [label, setLabel] = useState(initialValue?.label ?? "");
  const parsed = parseQuestionnaireKeyFigure({ value, label });

  return (
    <ReportDialogFrame
      open={open}
      onOpenChange={onOpenChange}
      className="sm:max-w-xl!"
      title={initialValue ? text.keyFigureDialog.editTitle : text.keyFigureDialog.createTitle}
      description={text.keyFigureDialog.description}
      footer={
        <>
          {onRemove ? (
            <CmsActionButton type="button" variant="outline" onClick={onRemove}>
              <Trash2 aria-hidden />
              {text.keyFigureDialog.remove}
            </CmsActionButton>
          ) : (
            <span />
          )}
          <CmsActionButton
            type="button"
            disabled={!parsed}
            onClick={() => {
              if (parsed) onSubmit(parsed);
            }}
          >
            {initialValue ? text.keyFigureDialog.save : text.keyFigureDialog.insert}
          </CmsActionButton>
        </>
      }
    >
      <div className="space-y-4 px-6 py-5">
        <CmsFormField label={text.keyFigureValue} htmlFor="key-figure-value" required>
          <CmsTextInput
            id="key-figure-value"
            value={value}
            maxLength={24}
            onChange={(event) => setValue(event.target.value)}
          />
        </CmsFormField>
        <CmsFormField label={text.keyFigureLabel} htmlFor="key-figure-label" required>
          <CmsTextInput
            id="key-figure-label"
            value={label}
            maxLength={140}
            onChange={(event) => setLabel(event.target.value)}
          />
        </CmsFormField>
      </div>
    </ReportDialogFrame>
  );
}
