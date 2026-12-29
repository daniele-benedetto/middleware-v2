import { z } from "zod";

import {
  forEachQuestionnaireRule,
  getQuestionnaireRuleIssues,
  getQuestionnaireRulePath,
  getQuestionnaireScaleValueCount,
  isQuestionnaireScaleValue,
  QUESTIONNAIRE_OTHER_OPTION_ID,
  QUESTIONNAIRE_SCALE_MAX_VALUES,
  questionnaireRuleSchema,
  resolveQuestionnaireLogic,
} from "@/lib/server/modules/questionnaires/schema/logic";

import type { QuestionnaireOtherAnswer } from "@/lib/server/modules/questionnaires/schema/logic";

export * from "@/lib/server/modules/questionnaires/schema/logic";

const fieldIdSchema = z.string().uuid();
const copyTextSchema = z.string().trim();
const dateSchema = z.iso.date();
const dateTimeSchema = z.iso.datetime({ offset: true });

export const questionnaireCopySchema = z.object({
  introduction: copyTextSchema.optional(),
  privacyNotice: copyTextSchema.optional(),
  privacyUrl: copyTextSchema.optional(),
  progressLabel: copyTextSchema,
  backLabel: copyTextSchema,
  nextLabel: copyTextSchema,
  submitLabel: copyTextSchema,
  requiredFieldsMessage: copyTextSchema,
  resumeMessage: copyTextSchema,
  successTitle: copyTextSchema,
  successMessage: copyTextSchema,
  alreadySubmittedTitle: copyTextSchema,
  alreadySubmittedMessage: copyTextSchema,
  closedTitle: copyTextSchema,
  closedMessage: copyTextSchema,
  earlyEndTitle: copyTextSchema.optional(),
  earlyEndMessage: copyTextSchema.optional(),
  resultsTitle: copyTextSchema,
  resultsEmptyMessage: copyTextSchema,
  completionCtaLabel: copyTextSchema.optional(),
  completionCtaHref: copyTextSchema.optional(),
});

const fieldBaseSchema = z.object({
  id: fieldIdSchema,
  label: copyTextSchema,
  description: copyTextSchema.optional(),
  required: z.boolean().default(false),
  publicResults: z.boolean().default(false),
  visibleWhen: questionnaireRuleSchema.optional(),
  requiredWhen: questionnaireRuleSchema.optional(),
});

const choiceOptionSchema = z.object({
  id: fieldIdSchema,
  label: copyTextSchema,
  exclusive: z.boolean().optional(),
  visibleWhen: questionnaireRuleSchema.optional(),
});

const numberAlternativeSchema = z.object({
  id: fieldIdSchema,
  label: copyTextSchema,
});

const textFieldSchema = fieldBaseSchema.extend({
  type: z.enum(["text", "textarea"]),
  placeholder: copyTextSchema.optional(),
  minLength: z.number().int().nonnegative().optional(),
  maxLength: z.number().int().nonnegative().optional(),
});

const numberFieldSchema = fieldBaseSchema
  .extend({
    type: z.enum(["integer", "decimal"]),
    integerVisualization: z.enum(["discrete", "histogram"]).optional(),
    min: z.number().finite().optional(),
    max: z.number().finite().optional(),
    step: z.number().finite().positive().optional(),
    alternatives: z.array(numberAlternativeSchema).optional(),
  })
  .refine((field) => field.min === undefined || field.max === undefined || field.min <= field.max, {
    message: "min must be less than or equal to max",
    path: ["max"],
  })
  .superRefine((field, context) => {
    if (field.type !== "integer" && field.integerVisualization !== undefined) {
      context.addIssue({
        code: "custom",
        message: "integerVisualization is only valid for integer fields",
        path: ["integerVisualization"],
      });
    }
  });

const booleanFieldSchema = fieldBaseSchema.extend({
  type: z.literal("boolean"),
  trueLabel: copyTextSchema,
  falseLabel: copyTextSchema,
});

const dateFieldSchema = fieldBaseSchema
  .extend({
    type: z.enum(["date", "datetime"]),
    temporalMeaning: z.enum(["distribution", "event"]).default("distribution"),
    timeDetail: z.enum(["none", "hourOfDay", "dayHour"]).default("none"),
    min: z.string().trim().optional(),
    max: z.string().trim().optional(),
  })
  .superRefine((field, context) => {
    const valueSchema = field.type === "date" ? dateSchema : dateTimeSchema;

    for (const key of ["min", "max"] as const) {
      const value = field[key];
      if (value && !valueSchema.safeParse(value).success) {
        context.addIssue({ code: "custom", message: `Invalid ${field.type}`, path: [key] });
      }
    }

    if (field.min && field.max && new Date(field.min).getTime() > new Date(field.max).getTime()) {
      context.addIssue({ code: "custom", message: "min must be before max", path: ["max"] });
    }

    if (field.type === "date" && field.timeDetail !== "none") {
      context.addIssue({
        code: "custom",
        message: "timeDetail is only valid for datetime fields",
        path: ["timeDetail"],
      });
    }
  });

const contactFieldSchema = fieldBaseSchema.extend({
  type: z.enum(["email", "phone", "url"]),
  placeholder: copyTextSchema.optional(),
});

export const choiceResultsOrderSchema = z.enum(["frequency", "definition"]);

export const QUESTIONNAIRE_OTHER_DEFAULT_LABEL = "Altro";
export const QUESTIONNAIRE_OTHER_DEFAULT_MAX_LENGTH = 200;

const choiceOtherShape = {
  allowOther: z.boolean().optional(),
  otherLabel: copyTextSchema.optional(),
  otherMaxLength: z.number().int().positive().max(2000).optional(),
};

const singleChoiceFieldSchema = fieldBaseSchema.extend({
  type: z.literal("singleChoice"),
  options: z.array(choiceOptionSchema),
  resultsOrder: choiceResultsOrderSchema.optional(),
  ...choiceOtherShape,
});

const multipleChoiceFieldSchema = fieldBaseSchema
  .extend({
    type: z.literal("multipleChoice"),
    options: z.array(choiceOptionSchema),
    resultsOrder: choiceResultsOrderSchema.optional(),
    ...choiceOtherShape,
    minSelections: z.number().int().nonnegative().optional(),
    maxSelections: z.number().int().nonnegative().optional(),
  })
  .refine(
    (field) =>
      field.minSelections === undefined ||
      field.maxSelections === undefined ||
      field.minSelections <= field.maxSelections,
    {
      message: "minSelections must be less than or equal to maxSelections",
      path: ["maxSelections"],
    },
  );

const scaleFieldSchema = fieldBaseSchema
  .extend({
    type: z.literal("scale"),
    min: z.number().finite(),
    max: z.number().finite(),
    step: z.number().finite().positive().optional(),
    minLabel: copyTextSchema.optional(),
    maxLabel: copyTextSchema.optional(),
  })
  .refine((field) => field.min <= field.max, {
    message: "min must be less than or equal to max",
    path: ["max"],
  })
  .refine((field) => getQuestionnaireScaleValueCount(field) <= QUESTIONNAIRE_SCALE_MAX_VALUES, {
    message: `A scale can offer at most ${QUESTIONNAIRE_SCALE_MAX_VALUES} values`,
    path: ["step"],
  });

const consentFieldSchema = fieldBaseSchema.extend({
  type: z.literal("consent"),
  consentText: copyTextSchema,
});

const informationFieldSchema = fieldBaseSchema.extend({
  type: z.literal("information"),
});

const gridItemSchema = z.object({
  id: fieldIdSchema,
  label: copyTextSchema,
});

const gridFieldSchema = fieldBaseSchema.extend({
  type: z.literal("grid"),
  rows: z.array(gridItemSchema),
  columns: z.array(gridItemSchema),
});

export const questionnaireFieldSchema = z.discriminatedUnion("type", [
  textFieldSchema,
  numberFieldSchema,
  booleanFieldSchema,
  dateFieldSchema,
  contactFieldSchema,
  singleChoiceFieldSchema,
  multipleChoiceFieldSchema,
  scaleFieldSchema,
  consentFieldSchema,
  informationFieldSchema,
  gridFieldSchema,
]);

export const questionnaireStepSchema = z.object({
  id: fieldIdSchema,
  title: copyTextSchema.optional(),
  description: copyTextSchema.optional(),
  visibleWhen: questionnaireRuleSchema.optional(),
  endWhen: questionnaireRuleSchema.optional(),
  fields: z.array(questionnaireFieldSchema),
});

const alternateTextSchema = z.object({
  label: copyTextSchema.optional(),
  description: copyTextSchema.optional(),
});

export const questionnaireAlternateWordingSchema = z.object({
  when: questionnaireRuleSchema.optional(),
  texts: z.record(fieldIdSchema, alternateTextSchema),
});

function addGridIssues(
  field: z.infer<typeof gridFieldSchema>,
  seenFieldIds: Set<string>,
  context: z.RefinementCtx,
  path: PropertyKey[],
) {
  field.rows.forEach((row, rowIndex) => {
    if (seenFieldIds.has(row.id)) {
      context.addIssue({
        code: "custom",
        message: "Grid row ids must be unique among fields and rows",
        path: [...path, "rows", rowIndex, "id"],
      });
    }
    seenFieldIds.add(row.id);
  });

  const seenColumnIds = new Set<string>();
  field.columns.forEach((column, columnIndex) => {
    if (seenColumnIds.has(column.id)) {
      context.addIssue({
        code: "custom",
        message: "Grid column ids must be unique",
        path: [...path, "columns", columnIndex, "id"],
      });
    }
    seenColumnIds.add(column.id);
  });
}

function addAlternativeIssues(
  alternatives: Array<z.infer<typeof numberAlternativeSchema>>,
  context: z.RefinementCtx,
  path: PropertyKey[],
) {
  const seenAlternativeIds = new Set<string>();
  alternatives.forEach((alternative, alternativeIndex) => {
    if (
      seenAlternativeIds.has(alternative.id) ||
      alternative.id === QUESTIONNAIRE_OTHER_OPTION_ID
    ) {
      context.addIssue({
        code: "custom",
        message: "Alternative ids must be unique and not reserved",
        path: [...path, "alternatives", alternativeIndex, "id"],
      });
    }
    seenAlternativeIds.add(alternative.id);
  });
}

export const questionnaireDefinitionSchema = z
  .object({
    version: z.literal(1),
    copy: questionnaireCopySchema,
    steps: z.array(questionnaireStepSchema),
    alternateWording: questionnaireAlternateWordingSchema.optional(),
  })
  .superRefine((definition, context) => {
    const seenStepIds = new Set<string>();
    const seenFieldIds = new Set<string>();

    definition.steps.forEach((step, stepIndex) => {
      if (seenStepIds.has(step.id)) {
        context.addIssue({
          code: "custom",
          message: "Step ids must be unique",
          path: ["steps", stepIndex, "id"],
        });
      }
      seenStepIds.add(step.id);

      const seenOptionIds = new Set<string>();
      step.fields.forEach((field, fieldIndex) => {
        if (seenFieldIds.has(field.id)) {
          context.addIssue({
            code: "custom",
            message: "Field ids must be unique",
            path: ["steps", stepIndex, "fields", fieldIndex, "id"],
          });
        }
        seenFieldIds.add(field.id);

        if (field.type === "grid") {
          addGridIssues(field, seenFieldIds, context, ["steps", stepIndex, "fields", fieldIndex]);
          return;
        }

        if ((field.type === "integer" || field.type === "decimal") && field.alternatives) {
          addAlternativeIssues(field.alternatives, context, [
            "steps",
            stepIndex,
            "fields",
            fieldIndex,
          ]);
          return;
        }

        if (field.type !== "singleChoice" && field.type !== "multipleChoice") return;

        field.options.forEach((option, optionIndex) => {
          if (seenOptionIds.has(option.id)) {
            context.addIssue({
              code: "custom",
              message: "Option ids must be unique",
              path: ["steps", stepIndex, "fields", fieldIndex, "options", optionIndex, "id"],
            });
          }
          seenOptionIds.add(option.id);
          if (option.id === QUESTIONNAIRE_OTHER_OPTION_ID) {
            context.addIssue({
              code: "custom",
              message: "Option id is reserved",
              path: ["steps", stepIndex, "fields", fieldIndex, "options", optionIndex, "id"],
            });
          }
        });
      });
    });

    forEachQuestionnaireRule(definition, ({ location, rule, controllers }) => {
      for (const issue of getQuestionnaireRuleIssues(rule, controllers)) {
        context.addIssue({
          code: "custom",
          message: issue.message,
          path: [...getQuestionnaireRulePath(location), ...issue.path],
        });
      }
    });
  });

function withOptionalRequirement<T extends z.ZodType>(schema: T, required: boolean) {
  return required ? schema : schema.optional();
}

function createTextAnswerSchema(field: Extract<QuestionnaireField, { type: "text" | "textarea" }>) {
  let schema = z.string().trim().min(1);
  if (field.minLength !== undefined) schema = schema.min(field.minLength);
  if (field.maxLength !== undefined) schema = schema.max(field.maxLength);
  return withOptionalRequirement(schema, field.required);
}

function createNumberAnswerSchema(
  field: Extract<QuestionnaireField, { type: "integer" | "decimal" | "scale" }>,
) {
  let schema = z.number().finite();
  if (field.type === "integer") schema = schema.int();
  if (field.min !== undefined) schema = schema.min(field.min);
  if (field.max !== undefined) schema = schema.max(field.max);
  if (field.type === "scale") {
    const scaleSchema = schema.refine((value) => isQuestionnaireScaleValue(field, value), {
      message: "Value is not one of the scale values",
    });
    return withOptionalRequirement(scaleSchema, field.required);
  }
  if (!field.alternatives?.length) return withOptionalRequirement(schema, field.required);

  const alternativeIds = new Set(field.alternatives.map((alternative) => alternative.id));
  const valueSchema = z.unknown().transform((value, context): number | string => {
    if (typeof value === "string" && alternativeIds.has(value)) return value;
    const result = schema.safeParse(value);
    if (result.success) return result.data;
    forwardIssues(context, result.error.issues);
    return z.NEVER;
  });
  return withOptionalRequirement(valueSchema, field.required);
}

function createDateAnswerSchema(field: Extract<QuestionnaireField, { type: "date" | "datetime" }>) {
  const baseSchema = field.type === "date" ? dateSchema : dateTimeSchema;
  const schema = baseSchema.superRefine((value, context) => {
    const timestamp = new Date(value).getTime();
    if (field.min && timestamp < new Date(field.min).getTime()) {
      context.addIssue({ code: "custom", message: "Date is before the minimum" });
    }
    if (field.max && timestamp > new Date(field.max).getTime()) {
      context.addIssue({ code: "custom", message: "Date is after the maximum" });
    }
  });
  return withOptionalRequirement(schema, field.required);
}

function forwardIssues(
  context: z.RefinementCtx,
  issues: readonly z.core.$ZodIssue[],
  path: PropertyKey[] = [],
) {
  for (const issue of issues) {
    context.addIssue({ ...issue, path: [...path, ...issue.path] } as Parameters<
      typeof context.addIssue
    >[0]);
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function getQuestionnaireOtherLabel(field: { otherLabel?: string }) {
  return field.otherLabel?.trim() || QUESTIONNAIRE_OTHER_DEFAULT_LABEL;
}

export function getQuestionnaireOtherMaxLength(field: { otherMaxLength?: number }) {
  return field.otherMaxLength ?? QUESTIONNAIRE_OTHER_DEFAULT_MAX_LENGTH;
}

function createGridAnswerSchema(field: QuestionnaireGridField) {
  const rowIds = field.rows.map((row) => row.id);
  const columnIds = new Set(field.columns.map((column) => column.id));
  const schema = z.record(z.string(), z.string()).superRefine((value, context) => {
    for (const [rowId, columnId] of Object.entries(value)) {
      if (!rowIds.includes(rowId)) {
        context.addIssue({ code: "custom", message: "Unknown grid row", path: [rowId] });
      } else if (!columnIds.has(columnId)) {
        context.addIssue({ code: "custom", message: "Unknown grid column", path: [rowId] });
      }
    }
    const missingRowIds = rowIds.filter((rowId) => value[rowId] === undefined);
    if (missingRowIds.length === rowIds.length) {
      context.addIssue({ code: "custom", message: "At least one row must be answered" });
    } else if (field.required) {
      for (const rowId of missingRowIds) {
        context.addIssue({ code: "custom", message: "Every row must be answered", path: [rowId] });
      }
    }
  });
  return withOptionalRequirement(schema, field.required);
}

function createChoiceValueSchema(field: QuestionnaireChoiceField) {
  const optionIds = new Set(field.options.map((option) => option.id));
  const optionSchema = z
    .string()
    .uuid()
    .refine((value) => optionIds.has(value), {
      message: "Unknown option",
    });
  if (!field.allowOther) return optionSchema;

  const otherSchema = z
    .object({ other: z.string().trim().min(1).max(getQuestionnaireOtherMaxLength(field)) })
    .strict();

  return z.unknown().transform((value, context): string | QuestionnaireOtherAnswer => {
    const result = isPlainObject(value)
      ? otherSchema.safeParse(value)
      : optionSchema.safeParse(value);
    if (result.success) return result.data;
    forwardIssues(context, result.error.issues);
    return z.NEVER;
  });
}

function hasUniqueChoiceValues(values: Array<string | QuestionnaireOtherAnswer>) {
  const optionIds = values.filter((value) => typeof value === "string");
  return new Set(optionIds).size === optionIds.length && values.length - optionIds.length <= 1;
}

function createChoiceAnswerSchema(field: QuestionnaireChoiceField) {
  const valueSchema = createChoiceValueSchema(field);

  if (field.type === "singleChoice") {
    return withOptionalRequirement(valueSchema, field.required);
  }

  const exclusiveIds = new Set(
    field.options.filter((option) => option.exclusive).map((option) => option.id),
  );
  let schema = z
    .array(valueSchema)
    .refine(hasUniqueChoiceValues, {
      message: "Choice values must be unique",
    })
    .refine(
      (values) =>
        values.length < 2 ||
        !values.some((value) => typeof value === "string" && exclusiveIds.has(value)),
      { message: "Exclusive option cannot be combined with other options" },
    );
  if (field.minSelections !== undefined) schema = schema.min(field.minSelections);
  if (field.maxSelections !== undefined) schema = schema.max(field.maxSelections);
  if (field.required) return schema.min(Math.max(field.minSelections ?? 0, 1));
  return z.preprocess(emptySelectionToUndefined, schema.optional());
}

function emptySelectionToUndefined(value: unknown) {
  return Array.isArray(value) && value.length === 0 ? undefined : value;
}

export function createQuestionnaireFieldAnswerSchema(field: QuestionnaireField) {
  switch (field.type) {
    case "text":
    case "textarea":
      return createTextAnswerSchema(field);
    case "integer":
    case "decimal":
    case "scale":
      return createNumberAnswerSchema(field);
    case "boolean":
      return withOptionalRequirement(z.boolean(), field.required);
    case "consent":
      return field.required ? z.literal(true) : z.boolean().optional();
    case "date":
    case "datetime":
      return createDateAnswerSchema(field);
    case "email":
      return withOptionalRequirement(z.string().trim().email(), field.required);
    case "phone":
      return withOptionalRequirement(z.string().trim().min(1), field.required);
    case "url":
      return withOptionalRequirement(z.string().trim().url(), field.required);
    case "singleChoice":
    case "multipleChoice":
      return createChoiceAnswerSchema(field);
    case "grid":
      return createGridAnswerSchema(field);
    case "information":
      return null;
  }
}

function createAnswersSchema(definition: QuestionnaireDefinition, stepId?: string) {
  const fields = definition.steps.flatMap((step) =>
    step.fields.map((field) => ({
      field,
      schema: createQuestionnaireFieldAnswerSchema(field),
      requiredSchema: field.required
        ? null
        : createQuestionnaireFieldAnswerSchema({ ...field, required: true }),
      validated: stepId === undefined || step.id === stepId,
    })),
  );
  const answerableIds = new Set(
    fields.filter(({ schema }) => schema !== null).map(({ field }) => field.id),
  );

  return z.record(z.string(), z.unknown()).transform((input, context) => {
    const unknownKeys = Object.keys(input).filter((key) => !answerableIds.has(key));
    if (unknownKeys.length > 0) {
      context.addIssue({ code: "unrecognized_keys", keys: unknownKeys, input });
    }

    const logic = resolveQuestionnaireLogic(definition, input);
    const output: Record<string, unknown> = {};

    for (const { field, schema, requiredSchema, validated } of fields) {
      if (!schema || !validated || !logic.visibleFieldIds.has(field.id)) continue;
      const value = input[field.id];
      const picksHiddenOption = (Array.isArray(value) ? value : [value]).some(
        (entry) => typeof entry === "string" && logic.hiddenOptionIds.has(entry),
      );
      if (picksHiddenOption) {
        context.addIssue({ code: "custom", message: "Unknown option", path: [field.id] });
        continue;
      }
      const fieldSchema =
        requiredSchema && logic.requiredFieldIds.has(field.id) ? requiredSchema : schema;
      const result = fieldSchema.safeParse(value);
      if (!result.success) forwardIssues(context, result.error.issues, [field.id]);
      else if (result.data !== undefined) output[field.id] = result.data;
    }

    return output;
  });
}

export function createQuestionnaireAnswersSchema(definition: QuestionnaireDefinition) {
  return createAnswersSchema(definition);
}

export function createQuestionnaireStepAnswersSchema(
  definition: QuestionnaireDefinition,
  stepId: string,
) {
  return createAnswersSchema(definition, stepId);
}

export type ChoiceResultsOrder = z.infer<typeof choiceResultsOrderSchema>;
export type QuestionnaireCopy = z.infer<typeof questionnaireCopySchema>;
export type QuestionnaireDefinition = z.infer<typeof questionnaireDefinitionSchema>;
export type QuestionnaireField = z.infer<typeof questionnaireFieldSchema>;
export type QuestionnaireAlternateWording = z.infer<typeof questionnaireAlternateWordingSchema>;
export type QuestionnaireAlternateTexts = QuestionnaireAlternateWording["texts"];
export type QuestionnaireStep = z.infer<typeof questionnaireStepSchema>;
export type QuestionnaireChoiceField = Extract<
  QuestionnaireField,
  { type: "singleChoice" | "multipleChoice" }
>;
export type QuestionnaireGridField = Extract<QuestionnaireField, { type: "grid" }>;
export type QuestionnaireGridAnswer = Record<string, string>;
export type QuestionnaireChoiceAnswerValue = string | QuestionnaireOtherAnswer;
export type QuestionnaireAnswers = z.infer<ReturnType<typeof createQuestionnaireAnswersSchema>>;
