"use client";

import { QuestionnaireItemListEditor } from "@/features/cms/questionnaires/components/questionnaire-item-list-editor";
import { i18n } from "@/lib/i18n";

import type { QuestionnaireGridField } from "@/lib/server/modules/questionnaires/schema/definition";

type Props = {
  field: QuestionnaireGridField;
  disabled: boolean;
  onChange: (field: QuestionnaireGridField) => void;
};

export function QuestionnaireGridSettings({ field, disabled, onChange }: Props) {
  const text = i18n.cms.forms.resources.questionnaires.grid;

  return (
    <div className="grid gap-4 border-t border-border pt-4 md:grid-cols-2">
      {(["rows", "columns"] as const).map((key) => (
        <QuestionnaireItemListEditor
          key={key}
          id={`${field.id}-${key}`}
          label={text[key]}
          addLabel={text.add[key]}
          newItemLabel={text.newItemLabel[key]}
          items={field[key]}
          disabled={disabled}
          onChange={(items) => onChange({ ...field, [key]: items })}
        />
      ))}
    </div>
  );
}
