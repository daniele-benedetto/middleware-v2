"use client";

import { CmsActionButton, CmsFormField, CmsTextInput } from "@/components/cms/primitives";
import { i18n } from "@/lib/i18n";

type Item = { id: string; label: string };

type Props<T extends Item> = {
  id: string;
  label: string;
  addLabel: string;
  newItemLabel: string;
  items: T[];
  disabled: boolean;
  onChange: (items: T[]) => void;
};

export function QuestionnaireItemListEditor<T extends Item>({
  id,
  label,
  addLabel,
  newItemLabel,
  items,
  disabled,
  onChange,
}: Props<T>) {
  return (
    <CmsFormField label={label} htmlFor={`${id}-0`}>
      <div className="space-y-2">
        {items.map((item, index) => (
          <div className="flex gap-2" key={item.id}>
            <CmsTextInput
              id={`${id}-${index}`}
              value={item.label}
              disabled={disabled}
              onChange={(event) =>
                onChange(
                  items.map((entry, entryIndex) =>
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
              onClick={() => onChange(items.filter((_, entryIndex) => entryIndex !== index))}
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
            onChange([...items, { id: crypto.randomUUID(), label: newItemLabel } as T])
          }
        >
          {addLabel}
        </CmsActionButton>
      </div>
    </CmsFormField>
  );
}
