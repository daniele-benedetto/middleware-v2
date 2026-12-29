import { createHash } from "node:crypto";

type ConditionValue = string | string[] | number;
export type Condition = { fieldId: string; operator: string; value?: ConditionValue };
export type Rule = Condition | { match: "all" | "any"; conditions: Condition[] };
export type Field = { id: string; type: string; label: string } & Record<string, unknown>;
export type Step = {
  id: string;
  title: string;
  description?: string;
  visibleWhen?: Rule;
  endWhen?: Rule;
  fields: Field[];
};
export type OptionEntry = readonly [key: string, label: string];
export type FieldSettings = {
  description?: string;
  required?: boolean;
  visibleWhen?: Rule;
};
export type ChoiceSettings = FieldSettings & {
  other?: string;
  ordered?: boolean;
  maxSelections?: number;
  exclusive?: readonly string[];
};
export type QuestionnaireSeed = {
  id: string;
  title: string;
  slug: string;
  definition: unknown;
  descriptionRich?: unknown;
  titleStyled?: unknown;
};

const OTHER_OPTION_ID = "ffffffff-ffff-4fff-8fff-ffffffffffff";
const OTHER_KEY = "altro";

export const baseCopy = {
  progressLabel: "Avanzamento",
  backLabel: "Indietro",
  nextLabel: "Avanti",
  submitLabel: "Invia",
  requiredFieldsMessage: "Compila i campi obbligatori.",
  resumeMessage: "Riprendi dove avevi interrotto.",
  alreadySubmittedTitle: "Grazie",
  alreadySubmittedMessage: "Hai già compilato questo questionario. Grazie per il tuo contributo.",
  closedTitle: "Questionario chiuso",
  closedMessage: "Questo questionario non accetta più risposte.",
  resultsTitle: "Risultati",
  resultsEmptyMessage: "Non ci sono ancora risultati da mostrare.",
  privacyUrl: "/privacy-policy",
};

export function allOf(...conditions: Condition[]): Rule {
  return { match: "all", conditions };
}

export function createQuestionnaireBuilder(namespace: string) {
  function stableId(key: string) {
    const hex = createHash("sha256").update(`${namespace}:${key}`).digest("hex");
    const variant = ((Number.parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
    return [
      hex.slice(0, 8),
      hex.slice(8, 12),
      `5${hex.slice(13, 16)}`,
      `${variant}${hex.slice(17, 20)}`,
      hex.slice(20, 32),
    ].join("-");
  }

  function fieldId(key: string) {
    return stableId(`field:${key}`);
  }

  function optionId(fieldKey: string, key: string) {
    return key === OTHER_KEY ? OTHER_OPTION_ID : stableId(`option:${fieldKey}:${key}`);
  }

  function alternativeId(fieldKey: string, key: string) {
    return stableId(`alternative:${fieldKey}:${key}`);
  }

  function stepId(key: string) {
    return stableId(`step:${key}`);
  }

  function optionCondition(operator: string, fieldKey: string, keys: string[]): Condition {
    return {
      fieldId: fieldId(fieldKey),
      operator,
      value: keys.map((key) => optionId(fieldKey, key)),
    };
  }

  function isOneOf(fieldKey: string, ...keys: string[]) {
    return optionCondition("isOneOf", fieldKey, keys);
  }

  function isNoneOf(fieldKey: string, ...keys: string[]) {
    return optionCondition("isNoneOf", fieldKey, keys);
  }

  function includesAny(fieldKey: string, ...keys: string[]) {
    return optionCondition("includesAny", fieldKey, keys);
  }

  function baseField(key: string, type: string, label: string, settings: FieldSettings) {
    return {
      id: fieldId(key),
      type,
      label,
      ...(settings.description ? { description: settings.description } : {}),
      required: settings.required ?? true,
      publicResults: false,
      ...(settings.visibleWhen ? { visibleWhen: settings.visibleWhen } : {}),
    };
  }

  function choice(
    type: "singleChoice" | "multipleChoice",
    key: string,
    label: string,
    entries: readonly OptionEntry[],
    settings: ChoiceSettings = {},
  ): Field {
    return {
      ...baseField(key, type, label, settings),
      options: entries.map(([optionKey, optionLabel]) => ({
        id: optionId(key, optionKey),
        label: optionLabel,
        ...(settings.exclusive?.includes(optionKey) ? { exclusive: true } : {}),
      })),
      ...(settings.ordered ? { resultsOrder: "definition" } : {}),
      ...(settings.other === undefined
        ? {}
        : {
            allowOther: true,
            ...(settings.other === "Altro" ? {} : { otherLabel: settings.other }),
          }),
      ...(settings.maxSelections === undefined ? {} : { maxSelections: settings.maxSelections }),
    };
  }

  function single(
    key: string,
    label: string,
    entries: readonly OptionEntry[],
    settings?: ChoiceSettings,
  ) {
    return choice("singleChoice", key, label, entries, settings);
  }

  function multiple(
    key: string,
    label: string,
    entries: readonly OptionEntry[],
    settings?: ChoiceSettings,
  ) {
    return choice("multipleChoice", key, label, entries, settings);
  }

  function decimal(
    key: string,
    label: string,
    alternatives: readonly OptionEntry[],
    settings: FieldSettings = {},
  ): Field {
    return {
      ...baseField(key, "decimal", label, settings),
      min: 0,
      max: 168,
      ...(alternatives.length === 0
        ? {}
        : {
            alternatives: alternatives.map(([alternativeKey, alternativeLabel]) => ({
              id: alternativeId(key, alternativeKey),
              label: alternativeLabel,
            })),
          }),
    };
  }

  function text(
    key: string,
    label: string,
    maxLength: number,
    settings: FieldSettings = {},
  ): Field {
    return {
      ...baseField(key, maxLength > 300 ? "textarea" : "text", label, {
        required: false,
        ...settings,
      }),
      maxLength,
    };
  }

  return {
    stableId,
    fieldId,
    optionId,
    alternativeId,
    stepId,
    isOneOf,
    isNoneOf,
    includesAny,
    baseField,
    single,
    multiple,
    decimal,
    text,
  };
}

function sqlLiteral(value: string) {
  return `'${value.replaceAll("'", "''")}'`;
}

function sqlJsonLiteral(value: unknown) {
  return value === undefined ? "NULL" : `${sqlLiteral(JSON.stringify(value))}::jsonb`;
}

export function createDescriptionRich(paragraphs: readonly string[]) {
  return {
    type: "doc",
    content: paragraphs.map((text) => ({
      type: "paragraph",
      content: [{ type: "text", text }],
    })),
  };
}

export function createQuestionnaireUpsertSql(questionnaires: readonly QuestionnaireSeed[]) {
  const inserts = questionnaires.map(
    ({ id, title, slug, definition, descriptionRich, titleStyled }) =>
      `INSERT INTO questionnaires (id, title, slug, "titleStyled", "descriptionRich", definition, status, "createdAt", "updatedAt") VALUES (${sqlLiteral(id)}, ${sqlLiteral(title)}, ${sqlLiteral(slug)}, ${sqlJsonLiteral(titleStyled)}, ${sqlJsonLiteral(descriptionRich)}, ${sqlJsonLiteral(definition)}, 'DRAFT', NOW(), NOW()) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, "titleStyled" = COALESCE(EXCLUDED."titleStyled", questionnaires."titleStyled"), "descriptionRich" = COALESCE(EXCLUDED."descriptionRich", questionnaires."descriptionRich"), definition = EXCLUDED.definition, "updatedAt" = NOW() WHERE questionnaires.status = 'DRAFT' AND questionnaires."firstResponseAt" IS NULL;`,
  );
  return ["BEGIN;", ...inserts, "COMMIT;", ""].join("\n");
}
