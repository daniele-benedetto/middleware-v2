"use client";

import {
  choiceMarkerClass,
  choiceOptionClass,
  questionnaireType,
} from "@/components/public/questionnaires/questionnaire-ui";
import { cn } from "@/lib/utils";

import type { QuestionnaireAnswerError } from "@/lib/questionnaires/flow";
import type { QuestionnaireGridField } from "@/lib/server/modules/questionnaires/schema/definition";
import type { CSSProperties } from "react";

function toGridAnswer(value: unknown): Record<string, string> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
}

const rowTemplateClass =
  "md:grid md:grid-cols-[minmax(9rem,1.4fr)_repeat(var(--grid-columns),minmax(0,1fr))] md:items-stretch";

export function QuestionnaireGridInput({
  field,
  value,
  error,
  inputId,
  labelId,
  describedBy,
  onChange,
}: {
  field: QuestionnaireGridField;
  value: unknown;
  error?: QuestionnaireAnswerError;
  inputId: string;
  labelId: string;
  describedBy?: string;
  onChange: (value: unknown) => void;
}) {
  const answer = toGridAnswer(value);
  const gridStyle = { "--grid-columns": field.columns.length } as CSSProperties;

  return (
    <div role="group" aria-labelledby={labelId} aria-describedby={describedBy} style={gridStyle}>
      <div aria-hidden className={cn("hidden border-b border-foreground pb-2", rowTemplateClass)}>
        <span />
        {field.columns.map((column) => (
          <span
            key={column.id}
            className="px-1 text-center font-heading text-[13px] leading-tight font-semibold text-muted"
          >
            {column.label}
          </span>
        ))}
      </div>
      <div className="grid gap-6 md:gap-0 md:divide-y md:divide-foreground/20">
        {field.rows.map((row) => {
          const rowLabelId = `${inputId}-${row.id}-label`;
          const missing = Boolean(error) && answer[row.id] === undefined;
          return (
            <div
              key={row.id}
              role="radiogroup"
              aria-labelledby={rowLabelId}
              aria-required={field.required}
              aria-invalid={missing}
              className={rowTemplateClass}
            >
              <div
                id={rowLabelId}
                className={cn(
                  questionnaireType.body,
                  "mb-2 leading-snug md:mb-0 md:flex md:items-center md:py-3 md:pr-3",
                  missing ? "text-accent" : undefined,
                )}
              >
                {row.label}
              </div>
              <div className="grid gap-2 md:contents">
                {field.columns.map((column) => {
                  const selected = answer[row.id] === column.id;
                  return (
                    <label
                      key={column.id}
                      className={cn(
                        choiceOptionClass(selected),
                        "md:min-h-0 md:justify-center md:border-0 md:bg-transparent md:px-1 md:py-3 md:shadow-none md:hover:bg-foreground/[0.03]",
                      )}
                    >
                      <input
                        id={`${inputId}-${row.id}-${column.id}`}
                        type="radio"
                        name={`${field.id}-${row.id}`}
                        className={choiceMarkerClass}
                        checked={selected}
                        required={field.required}
                        onChange={() => onChange({ ...answer, [row.id]: column.id })}
                      />
                      <span className="md:sr-only">{column.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
