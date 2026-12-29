"use client";

import { CmsFormField, CmsMetaText, CmsTextarea } from "@/components/cms/primitives";
import { QuestionnaireRuleEditor } from "@/features/cms/questionnaires/components/questionnaire-rule-editor";
import { i18n } from "@/lib/i18n";
import {
  listQuestionnaireRuleSourceFields,
  type QuestionnaireAlternateWording,
  type QuestionnaireDefinition,
  type QuestionnaireField,
} from "@/lib/server/modules/questionnaires/schema/definition";

type TextKind = "label" | "description";
type WordingItem = { id: string; kind: TextKind; original: string };

const text = i18n.cms.forms.resources.questionnaires;
const emptyWording: QuestionnaireAlternateWording = { texts: {} };

function listAnswerLabels(field: QuestionnaireField) {
  switch (field.type) {
    case "singleChoice":
    case "multipleChoice":
      return field.options;
    case "integer":
    case "decimal":
      return field.alternatives ?? [];
    case "grid":
      return [...field.rows, ...field.columns];
    default:
      return [];
  }
}

function toItems(id: string, label?: string, description?: string): WordingItem[] {
  return [
    ...(label ? [{ id, kind: "label" as const, original: label }] : []),
    ...(description ? [{ id, kind: "description" as const, original: description }] : []),
  ];
}

function withText(
  wording: QuestionnaireAlternateWording,
  { id, kind }: WordingItem,
  value: string,
): QuestionnaireAlternateWording {
  const { [id]: current, ...others } = wording.texts;
  const { [kind]: _previous, ...rest } = current ?? {};
  const next = value ? { ...rest, [kind]: value } : rest;
  return {
    ...wording,
    texts: Object.keys(next).length > 0 ? { ...others, [id]: next } : others,
  };
}

export function QuestionnaireAlternateWordingEditor({
  definition,
  disabled,
  onChange,
}: {
  definition: QuestionnaireDefinition;
  disabled: boolean;
  onChange: (wording: QuestionnaireAlternateWording) => void;
}) {
  const wording = definition.alternateWording ?? emptyWording;

  const renderItem = (item: WordingItem) => {
    const inputId = `alternate-${item.id}-${item.kind}`;
    return (
      <CmsFormField key={inputId} label={item.original} htmlFor={inputId}>
        <CmsTextarea
          id={inputId}
          rows={1}
          disabled={disabled}
          placeholder={text.alternateWording.unchanged}
          value={wording.texts[item.id]?.[item.kind] ?? ""}
          onChange={(event) => onChange(withText(wording, item, event.target.value))}
        />
      </CmsFormField>
    );
  };

  return (
    <section className="space-y-6" aria-labelledby="questionnaire-alternate-wording-title">
      <div className="border-b border-foreground pb-4">
        <CmsMetaText variant="category">{text.alternateWording.kicker}</CmsMetaText>
        <h2
          id="questionnaire-alternate-wording-title"
          className="mt-1 font-ui text-2xl font-black uppercase tracking-tight"
        >
          {text.alternateWording.title}
        </h2>
        <CmsMetaText>{text.alternateWording.hint}</CmsMetaText>
      </div>
      <QuestionnaireRuleEditor
        id="alternate-wording-when"
        rule={wording.when}
        sources={listQuestionnaireRuleSourceFields(definition, { kind: "all" })}
        disabled={disabled}
        text={text.rules.alternateWording}
        onChange={(when) => onChange({ ...wording, when })}
      />
      {definition.steps.map((step) => (
        <section key={step.id} className="space-y-4 border-t border-foreground pt-4">
          <CmsMetaText variant="category">{step.title || text.untitledStep}</CmsMetaText>
          {toItems(step.id, step.title, step.description).map(renderItem)}
          {step.fields.map((field) => (
            <div key={field.id} className="space-y-3 border-t border-border pt-4">
              {toItems(field.id, field.label, field.description).map(renderItem)}
              <div className="grid gap-3 pl-4 md:grid-cols-2">
                {listAnswerLabels(field)
                  .flatMap((answer) => toItems(answer.id, answer.label))
                  .map(renderItem)}
              </div>
            </div>
          ))}
        </section>
      ))}
    </section>
  );
}
