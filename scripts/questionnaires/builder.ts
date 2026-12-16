import { createHash } from "node:crypto";

type ConditionValue = string | string[] | number;
export type Condition = { fieldId: string; operator: string; value?: ConditionValue };
export type Rule = Condition | { match: "all" | "any"; conditions: Condition[] };
type Option = { id: string; label: string; visibleWhen?: Rule; exclusive?: true };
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

type ContactCopy = { question: string; usage: string };

const defaultContactCopy: ContactCopy = {
  question: "Vuoi che ti ricontattiamo?",
  usage:
    "Il tuo recapito sarà utilizzato soltanto per ricontattarti nell'ambito di questa inchiesta.",
};

const OTHER_OPTION_ID = "ffffffff-ffff-4fff-8fff-ffffffffffff";
const OTHER_KEY = "altro";

export const NO_ANSWER = ["preferisco-non-rispondere", "Preferisco non rispondere"] as const;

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

export function keysExcept(entries: readonly OptionEntry[], ...excluded: string[]) {
  return [...entries.map(([key]) => key).filter((key) => !excluded.includes(key)), OTHER_KEY];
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

  function gridItemId(fieldKey: string, kind: "row" | "column", key: string) {
    return stableId(`${kind}:${fieldKey}:${key}`);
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

  function includesAll(fieldKey: string, ...keys: string[]) {
    return optionCondition("includesAll", fieldKey, keys);
  }

  function selectedAtLeast(fieldKey: string, count: number): Condition {
    return { fieldId: fieldId(fieldKey), operator: "selectedAtLeast", value: count };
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

  function piped(
    type: "singleChoice" | "multipleChoice",
    key: string,
    label: string,
    sourceKey: string,
    entries: readonly OptionEntry[],
    otherLabel: string,
    settings: FieldSettings,
  ): Field {
    const options: Option[] = [...entries, [OTHER_KEY, otherLabel] as const].map(
      ([optionKey, optionLabel]) => ({
        id: stableId(`option:${key}:${optionKey}`),
        label: optionLabel,
        visibleWhen: includesAny(sourceKey, optionKey),
      }),
    );
    return { ...baseField(key, type, label, settings), options };
  }

  function integer(
    key: string,
    label: string,
    min: number,
    max: number,
    settings: FieldSettings = {},
  ) {
    return {
      ...baseField(key, "integer", label, settings),
      min,
      max,
      integerVisualization: "histogram",
    };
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

  function information(key: string, label: string, description?: string): Field {
    return baseField(key, "information", label, { required: false, description });
  }

  function grid(
    key: string,
    label: string,
    rows: readonly OptionEntry[],
    columns: readonly OptionEntry[],
    settings: FieldSettings = {},
  ): Field {
    return {
      ...baseField(key, "grid", label, settings),
      rows: rows.map(([rowKey, rowLabel]) => ({
        id: gridItemId(key, "row", rowKey),
        label: rowLabel,
      })),
      columns: columns.map(([columnKey, columnLabel]) => ({
        id: gridItemId(key, "column", columnKey),
        label: columnLabel,
      })),
    };
  }

  function contactStep(copy: ContactCopy = defaultContactCopy): Step {
    return {
      id: stepId("contatti"),
      title: "Rimaniamo in contatto",
      fields: [
        single(
          "ricontatto",
          copy.question,
          [
            ["si", "Sì"],
            ["no", "No"],
          ],
          { required: false },
        ),
        single(
          "canale",
          "Come preferisci essere ricontattato?",
          [
            ["telefono", "Tramite telefono"],
            ["email", "Tramite e-mail"],
          ],
          { visibleWhen: isOneOf("ricontatto", "si") },
        ),
        baseField("telefono", "phone", "Numero di telefono", {
          visibleWhen: isOneOf("canale", "telefono"),
        }),
        baseField("email", "email", "Indirizzo e-mail", {
          visibleWhen: isOneOf("canale", "email"),
        }),
        information("uso-recapito", copy.usage),
      ],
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
    includesAll,
    selectedAtLeast,
    baseField,
    single,
    multiple,
    piped,
    integer,
    decimal,
    text,
    information,
    grid,
    contactStep,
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
