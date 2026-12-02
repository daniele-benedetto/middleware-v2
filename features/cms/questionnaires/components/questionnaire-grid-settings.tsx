"use client";

import { CmsActionButton, CmsFormField, CmsTextInput } from "@/components/cms/primitives";
import { i18n } from "@/lib/i18n";

import type { QuestionnaireGridField } from "@/lib/server/modules/questionnaires/schema/definition";

type GridItem = QuestionnaireGridField["rows"][number];
type GridItemsKey = "rows" | "columns";

type Props = {
  field: QuestionnaireGridField;
  disabled: boolean;
  onChange: (field: QuestionnaireGridField) => void;
};

export function QuestionnaireGridSettings({ field, disabled, onChange }: Props) {
  const text = i18n.cms.forms.resources.questionnaires.grid;
  const setItems = (key: GridItemsKey, items: GridItem[]) => onChange({ ...field, [key]: items });

  return (
    <div className="grid gap-4 border-t border-border pt-4 md:grid-cols-2">
      {(["rows", "columns"] as const).map((key) => (
        <CmsFormField key={key} label={text[key]} htmlFor={`${field.id}-${key}-0`}>
          <div className="space-y-2">
            {field[key].map((item, index) => (
              <div className="flex gap-2" key={item.id}>
                <CmsTextInput
                  id={`${field.id}-${key}-${index}`}
                  value={item.label}
                  disabled={disabled}
                  onChange={(event) =>
                    setItems(
                      key,
                      field[key].map((entry, entryIndex) =>
                        entryIndex === index ? { ...entry, label: event.target.value } : entry,
                      ),
                    )
                  }
                />
                <CmsActionButton
                  type="button"
                  size="xs"
                  variant="ghost"
                  disabled={disabled}
                  onClick={() =>
                    setItems(
                      key,
                      field[key].filter((_, entryIndex) => entryIndex !== index),
                    )
                  }
                >
                  {i18n.cms.forms.resources.questionnaires.remove}
                </CmsActionButton>
              </div>
            ))}
            <CmsActionButton
              type="button"
              size="xs"
              variant="ghost"
              disabled={disabled}
              onClick={() =>
                setItems(key, [
                  ...field[key],
                  { id: crypto.randomUUID(), label: text.newItemLabel[key] },
                ])
              }
            >
              {text.add[key]}
            </CmsActionButton>
          </div>
        </CmsFormField>
      ))}
    </div>
  );
}
