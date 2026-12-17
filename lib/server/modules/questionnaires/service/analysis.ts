import "server-only";

import { issueTitleStyledSchema } from "@/lib/server/modules/issues/schema";
import {
  publicQuestionnaireAnalysisDtoSchema,
  QUESTIONNAIRE_ANALYSIS_TIMEZONE,
  type PublicQuestionnaireAnalysisDto,
} from "@/lib/server/modules/questionnaires/dto/public";
import {
  createQuestionnaireFieldAnswerSchema,
  questionnaireDefinitionSchema,
  questionnaireHomeVariantSchema,
} from "@/lib/server/modules/questionnaires/schema";
import {
  getQuestionnaireOtherLabel,
  QUESTIONNAIRE_OTHER_OPTION_ID,
  resolveQuestionnaireLogic,
} from "@/lib/server/modules/questionnaires/schema/definition";
import {
  getQuestionnaireGridRowAnswer,
  toQuestionnaireGridRowFields,
} from "@/lib/server/modules/questionnaires/schema/grid";
import {
  toPublicQuestionnaireAnalysisField,
  toPublicQuestionnaireGridField,
} from "@/lib/server/modules/questionnaires/service/public-analysis";
import {
  calculateMean,
  calculateMedian,
  calculatePercentage,
  calculateQuartiles,
  createHourlyDistribution,
  createNumericDistribution,
  createTemporalDistribution,
  resolveIntegerVisualization,
  roundStatistic,
} from "@/lib/server/modules/questionnaires/service/statistics";
import { parseOutput } from "@/lib/server/validation/output";

import type {
  QuestionnaireDefinition,
  QuestionnaireField,
  QuestionnaireStep,
} from "@/lib/server/modules/questionnaires/schema";
import type {
  ChoiceResultsOrder,
  QuestionnaireChoiceAnswerValue,
  QuestionnaireGridField,
} from "@/lib/server/modules/questionnaires/schema/definition";

export type AnalysisResponseRecord = {
  answers: unknown;
  hiddenOptionIds?: ReadonlySet<string>;
};

type AnalysisRecord = {
  id: string;
  title: string;
  titleStyled?: unknown;
  homeVariant?: unknown;
  descriptionRich: unknown;
  closedAt: Date | null;
  definition: unknown;
  responses: AnalysisResponseRecord[];
};

type ParsedFieldValues = {
  values: unknown[];
  hiddenOptionSets: Array<ReadonlySet<string> | undefined>;
  missingCount: number;
  invalidCount: number;
};

function getAnswers(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function isMissingAnswer(value: unknown) {
  return value === undefined || (Array.isArray(value) && value.length === 0);
}

function parseFieldValues(
  field: QuestionnaireField,
  records: AnalysisResponseRecord[],
): ParsedFieldValues {
  const schema = createQuestionnaireFieldAnswerSchema(field);
  if (!schema) {
    return { values: [], hiddenOptionSets: [], missingCount: records.length, invalidCount: 0 };
  }

  const values: unknown[] = [];
  const hiddenOptionSets: Array<ReadonlySet<string> | undefined> = [];
  let missingCount = 0;
  let invalidCount = 0;

  for (const record of records) {
    const value = getAnswers(record.answers)[field.id];
    if (isMissingAnswer(value)) {
      missingCount += 1;
      continue;
    }

    const result = schema.safeParse(value);
    if (!result.success) invalidCount += 1;
    else if (result.data === undefined) missingCount += 1;
    else {
      values.push(result.data);
      hiddenOptionSets.push(record.hiddenOptionIds);
    }
  }

  return { values, hiddenOptionSets, missingCount, invalidCount };
}

const ANALYSIS_FIELD_TYPES = [
  "boolean",
  "singleChoice",
  "multipleChoice",
  "scale",
  "integer",
  "decimal",
  "date",
  "datetime",
] as const;

type AnalysisFieldType = (typeof ANALYSIS_FIELD_TYPES)[number];
type AnalysisSourceField = Extract<QuestionnaireField, { type: AnalysisFieldType }>;

export function isQuestionnaireAnalysisField(
  field: QuestionnaireField,
): field is AnalysisSourceField {
  return (ANALYSIS_FIELD_TYPES as readonly string[]).includes(field.type);
}

function createBase(field: AnalysisSourceField, values: ParsedFieldValues) {
  return {
    id: field.id,
    label: field.label,
    description: field.description ?? null,
    fieldType: field.type,
    hasResponses: values.values.length > 0,
    responseCount: values.values.length,
    missingCount: values.missingCount,
  };
}

function aggregateBoolean(
  field: Extract<QuestionnaireField, { type: "boolean" }>,
  parsed: ParsedFieldValues,
) {
  const answers = parsed.values as boolean[];
  const trueCount = answers.filter(Boolean).length;
  const falseCount = answers.length - trueCount;
  return {
    ...createBase(field, parsed),
    kind: "boolean" as const,
    trueLabel: field.trueLabel,
    falseLabel: field.falseLabel,
    trueCount,
    falseCount,
    truePercentage: calculatePercentage(trueCount, answers.length),
    falsePercentage: calculatePercentage(falseCount, answers.length),
  };
}

type ChoiceField = Extract<QuestionnaireField, { type: "singleChoice" | "multipleChoice" }>;

type SourceChoiceOption = {
  id: string;
  label: string;
  isOther?: true;
  pinnedLast: boolean;
  conditional: boolean;
};

type CountedChoiceOption = SourceChoiceOption & {
  count: number;
  baseCount: number;
  share: number;
  definitionIndex: number;
};

function countChoiceSelections(field: ChoiceField, values: unknown[]) {
  const counts = new Map(field.options.map((option) => [option.id, 0]));
  for (const value of values) {
    const selected = (
      field.type === "multipleChoice" ? value : [value]
    ) as QuestionnaireChoiceAnswerValue[];
    for (const item of selected) {
      const optionId = typeof item === "string" ? item : QUESTIONNAIRE_OTHER_OPTION_ID;
      counts.set(optionId, (counts.get(optionId) ?? 0) + 1);
    }
  }
  return counts;
}

function listSourceChoiceOptions(field: ChoiceField): SourceChoiceOption[] {
  return [
    ...field.options.map((option) => ({
      id: option.id,
      label: option.label,
      pinnedLast: option.exclusive === true,
      conditional: option.visibleWhen !== undefined,
    })),
    ...(field.allowOther
      ? [
          {
            id: QUESTIONNAIRE_OTHER_OPTION_ID,
            label: getQuestionnaireOtherLabel(field),
            isOther: true as const,
            pinnedLast: true,
            conditional: false,
          },
        ]
      : []),
  ];
}

function countOptionOffers(optionId: string, parsed: ParsedFieldValues) {
  return parsed.hiddenOptionSets.filter((hidden) => !hidden?.has(optionId)).length;
}

function compareByShare(left: CountedChoiceOption, right: CountedChoiceOption) {
  return right.share - left.share || left.definitionIndex - right.definitionIndex;
}

function compareByDefinition(left: CountedChoiceOption, right: CountedChoiceOption) {
  return left.definitionIndex - right.definitionIndex;
}

function sortChoiceOptions<T extends CountedChoiceOption>(
  options: T[],
  resultsOrder: ChoiceResultsOrder,
): T[] {
  const compare = resultsOrder === "definition" ? compareByDefinition : compareByShare;
  const ranked = options.filter((option) => !option.pinnedLast).sort(compare);
  const pinned = options.filter((option) => option.pinnedLast).sort(compareByDefinition);
  return [...ranked, ...pinned];
}

function aggregateChoice(field: ChoiceField, parsed: ParsedFieldValues) {
  const counts = countChoiceSelections(field, parsed.values);
  const counted: CountedChoiceOption[] = listSourceChoiceOptions(field).map(
    (option, definitionIndex) => {
      const count = counts.get(option.id) ?? 0;
      const baseCount = option.conditional
        ? countOptionOffers(option.id, parsed)
        : parsed.values.length;
      return {
        ...option,
        count,
        baseCount,
        share: baseCount === 0 ? 0 : count / baseCount,
        definitionIndex,
      };
    },
  );
  const rankByOptionId = new Map(
    [...counted].sort(compareByShare).map((option, index) => [option.id, index + 1]),
  );
  const resultsOrder = field.resultsOrder ?? "frequency";
  const options = sortChoiceOptions(counted, resultsOrder).map((option) => ({
    id: option.id,
    label: option.label,
    count: option.count,
    percentage: calculatePercentage(option.count, option.baseCount),
    rank: rankByOptionId.get(option.id) ?? 1,
    ...(option.isOther ? { isOther: true as const } : {}),
    ...(option.conditional ? { conditional: true as const, baseCount: option.baseCount } : {}),
  }));

  return {
    ...createBase(field, parsed),
    kind: "choice" as const,
    multiple: field.type === "multipleChoice",
    resultsOrder,
    options,
  };
}

function aggregateNumber(
  field: Extract<QuestionnaireField, { type: "scale" | "integer" | "decimal" }>,
  parsed: ParsedFieldValues,
) {
  const answers = parsed.values.filter((value): value is number => typeof value === "number");
  const distribution = createNumericDistribution(field, answers, parsed.values.length);
  const quartiles = calculateQuartiles(answers);

  return {
    ...createBase(field, parsed),
    kind: "number" as const,
    numericType: field.type,
    ...(field.type === "integer"
      ? { integerVisualization: resolveIntegerVisualization(field, answers) }
      : {}),
    ...(field.type === "scale" ? toScaleLabels(field) : {}),
    minimum: answers.length ? roundStatistic(Math.min(...answers)) : null,
    maximum: answers.length ? roundStatistic(Math.max(...answers)) : null,
    average: calculateMean(answers),
    median: calculateMedian(answers),
    ...quartiles,
    ...distribution,
    ...(field.type !== "scale" && field.alternatives?.length
      ? { alternatives: countNumberAlternatives(field.alternatives, parsed.values) }
      : {}),
  };
}

function toScaleLabels(field: Extract<QuestionnaireField, { type: "scale" }>) {
  return {
    ...(field.minLabel ? { minLabel: field.minLabel } : {}),
    ...(field.maxLabel ? { maxLabel: field.maxLabel } : {}),
  };
}

function countNumberAlternatives(
  alternatives: Array<{ id: string; label: string }>,
  values: unknown[],
) {
  return alternatives.map((alternative) => {
    const count = values.filter((value) => value === alternative.id).length;
    return { ...alternative, count, percentage: calculatePercentage(count, values.length) };
  });
}

function hasHourDetail(timeDetail: "none" | "hourOfDay" | "dayHour") {
  return timeDetail === "hourOfDay" || timeDetail === "dayHour";
}

function aggregateDate(
  field: Extract<QuestionnaireField, { type: "date" | "datetime" }>,
  parsed: ParsedFieldValues,
) {
  const answers = parsed.values as string[];
  const temporal = createTemporalDistribution(answers, field.temporalMeaning);
  const sorted = [...answers].sort(
    (left, right) => new Date(left).getTime() - new Date(right).getTime(),
  );

  return {
    ...createBase(field, parsed),
    kind: "date" as const,
    temporalType: field.type,
    temporalMeaning: field.temporalMeaning,
    timeDetail: field.timeDetail,
    timezone: QUESTIONNAIRE_ANALYSIS_TIMEZONE,
    minimum: sorted[0] ?? null,
    maximum: sorted.at(-1) ?? null,
    ...temporal,
    ...(field.type === "datetime" && hasHourDetail(field.timeDetail)
      ? { hourDistribution: createHourlyDistribution(answers) }
      : {}),
  };
}

export function aggregateQuestionnaireAnalysisField(
  field: QuestionnaireField,
  records: AnalysisResponseRecord[],
) {
  if (!isQuestionnaireAnalysisField(field)) return null;
  const parsed = parseFieldValues(field, records);

  if (field.type === "boolean") return aggregateBoolean(field, parsed);
  if (field.type === "singleChoice" || field.type === "multipleChoice") {
    return aggregateChoice(field, parsed);
  }
  if (field.type === "scale" || field.type === "integer" || field.type === "decimal") {
    return aggregateNumber(field, parsed);
  }
  if (field.type === "date" || field.type === "datetime") return aggregateDate(field, parsed);
  return null;
}

function toGridRowRecords(
  fieldId: string,
  rowId: string,
  records: AnalysisResponseRecord[],
): AnalysisResponseRecord[] {
  return records.map((record) => {
    const value = getQuestionnaireGridRowAnswer(getAnswers(record.answers)[fieldId], rowId);
    return { answers: value === undefined ? {} : { [rowId]: value } };
  });
}

export function aggregateQuestionnaireGridRows(
  field: QuestionnaireGridField,
  records: AnalysisResponseRecord[],
) {
  return toQuestionnaireGridRowFields(field).map((rowField) =>
    aggregateChoice(
      rowField,
      parseFieldValues(rowField, toGridRowRecords(field.id, rowField.id, records)),
    ),
  );
}

function toPublicSectionFields(
  field: QuestionnaireField,
  records: AnalysisResponseRecord[],
): PublicQuestionnaireAnalysisDto["fields"] {
  if (field.type === "grid") {
    return [toPublicQuestionnaireGridField(field, aggregateQuestionnaireGridRows(field, records))];
  }
  const analysis = aggregateQuestionnaireAnalysisField(field, records);
  return analysis ? [toPublicQuestionnaireAnalysisField(analysis)] : [];
}

function hasConditionalOptions(definition: QuestionnaireDefinition) {
  return definition.steps.some((step) =>
    step.fields.some(
      (field) =>
        (field.type === "singleChoice" || field.type === "multipleChoice") &&
        field.options.some((option) => option.visibleWhen !== undefined),
    ),
  );
}

export function withQuestionnaireOptionVisibility<T extends AnalysisResponseRecord>(
  definition: QuestionnaireDefinition,
  records: T[],
): T[] {
  if (!hasConditionalOptions(definition)) return records;
  return records.map((record) => ({
    ...record,
    hiddenOptionIds: resolveQuestionnaireLogic(definition, getAnswers(record.answers))
      .hiddenOptionIds,
  }));
}

type PublicAnalysisSection = {
  id: string;
  title: string | null;
  description: string | null;
  fields: PublicQuestionnaireAnalysisDto["fields"];
};

function toOptionalCopy(value: string | undefined) {
  return value ? value : null;
}

function toPublicAnalysisSection(
  step: QuestionnaireStep,
  records: AnalysisResponseRecord[],
): PublicAnalysisSection {
  return {
    id: step.id,
    title: toOptionalCopy(step.title),
    description: toOptionalCopy(step.description),
    fields: step.fields
      .filter((field) => field.publicResults)
      .flatMap((field) => toPublicSectionFields(field, records)),
  };
}

function toSectionReference({ fields, ...section }: PublicAnalysisSection) {
  return { ...section, fieldIds: fields.map((field) => field.id) };
}

export function toPublicQuestionnaireAnalysis(
  record: AnalysisRecord,
): PublicQuestionnaireAnalysisDto | null {
  if (!record.closedAt) return null;
  const definition = questionnaireDefinitionSchema.parse(record.definition);
  const responses = withQuestionnaireOptionVisibility(definition, record.responses);
  const sections = definition.steps
    .map((step) => toPublicAnalysisSection(step, responses))
    .filter((section) => section.fields.length > 0);
  const fields = sections.flatMap((section) => section.fields);

  if (fields.length === 0) return null;

  return parseOutput(
    {
      analysisVersion: 1,
      id: record.id,
      title: record.title,
      titleStyled:
        record.titleStyled === null || record.titleStyled === undefined
          ? null
          : issueTitleStyledSchema.parse(record.titleStyled),
      homeVariant: questionnaireHomeVariantSchema.parse(record.homeVariant ?? "black"),
      descriptionRich: record.descriptionRich ?? null,
      closedAt: record.closedAt.toISOString(),
      fields,
      sections: sections.map(toSectionReference),
    },
    publicQuestionnaireAnalysisDtoSchema,
  );
}
