import { normalizeAnswersForSubmission } from "@/lib/questionnaires/flow";
import {
  createQuestionnaireAnswersSchema,
  questionnaireDefinitionSchema,
  resolveQuestionnaireLogic,
} from "@/lib/server/modules/questionnaires/schema/definition";
import {
  alternativeId,
  buildLavoroSocialeContactDefinition,
  buildLavoroSocialeDefinition,
  createLavoroSocialeSql,
  fieldId,
  optionId,
} from "@/scripts/questionnaires/lavoro-sociale-modena";

import type {
  QuestionnaireDefinition,
  QuestionnaireField,
} from "@/lib/server/modules/questionnaires/schema/definition";

type Answers = Record<string, unknown>;

const definition = questionnaireDefinitionSchema.parse(buildLavoroSocialeDefinition());
const contactDefinition = questionnaireDefinitionSchema.parse(
  buildLavoroSocialeContactDefinition(),
);
const fields = definition.steps.flatMap((step) => step.fields);

function sampleAnswer(field: QuestionnaireField, hiddenOptionIds: ReadonlySet<string>) {
  switch (field.type) {
    case "singleChoice":
    case "multipleChoice": {
      const option = field.options.find((candidate) => !hiddenOptionIds.has(candidate.id));
      const value = option ? option.id : { other: "Altro" };
      return field.type === "singleChoice" ? value : [value];
    }
    case "grid":
      return Object.fromEntries(field.rows.map((row) => [row.id, field.columns[0].id]));
    case "integer":
    case "decimal":
    case "scale":
      return field.min ?? 0;
    case "email":
      return "persona@example.org";
    case "phone":
      return "3330000000";
    case "boolean":
    case "consent":
      return true;
    default:
      return "Risposta";
  }
}

function fillRequired(target: QuestionnaireDefinition, preset: Answers): Answers {
  const answers = { ...preset };
  const targetFields = target.steps.flatMap((step) => step.fields);
  for (let round = 0; round < 20; round += 1) {
    const logic = resolveQuestionnaireLogic(target, answers);
    const missing = targetFields.filter(
      (field) => logic.requiredFieldIds.has(field.id) && answers[field.id] === undefined,
    );
    if (missing.length === 0) return answers;
    for (const field of missing) answers[field.id] = sampleAnswer(field, logic.hiddenOptionIds);
  }
  throw new Error("Required answers did not converge");
}

function answer(key: string, ...options: string[]) {
  return { [fieldId(key)]: options.map((option) => optionId(key, option)) };
}

function single(key: string, option: string) {
  return { [fieldId(key)]: optionId(key, option) };
}

function expectValidSubmission(target: QuestionnaireDefinition, preset: Answers) {
  const answers = fillRequired(target, preset);
  const result = createQuestionnaireAnswersSchema(target).safeParse(answers);
  expect(result.error?.issues ?? []).toEqual([]);
  return resolveQuestionnaireLogic(target, answers);
}

const answersSchema = createQuestionnaireAnswersSchema(definition);

function isVisible(logic: ReturnType<typeof resolveQuestionnaireLogic>, key: string) {
  return logic.visibleFieldIds.has(fieldId(key));
}

function offeredLabels(logic: ReturnType<typeof resolveQuestionnaireLogic>, key: string) {
  const field = fields.find((candidate) => candidate.id === fieldId(key));
  if (field?.type !== "singleChoice" && field?.type !== "multipleChoice") {
    throw new Error(`Missing choice field ${key}`);
  }
  return field.options
    .filter((option) => !logic.hiddenOptionIds.has(option.id))
    .map((option) => option.label);
}

const working = single("attivita-attuale", "si");

describe("lavoro sociale a Modena questionnaire", () => {
  it("is a valid definition with unique stable ids and private results by default", () => {
    expect(definition.steps.map((step) => step.title)).toEqual([
      "Che cosa fai e dove lavori",
      "Con chi lavori",
      "In quali condizioni lavori",
      "Come è organizzato il tuo lavoro",
      "Come vivi il tuo lavoro",
      "Il tuo lavoro e il territorio",
      "Qualcosa su di te",
      "Prima di concludere",
    ]);
    expect(buildLavoroSocialeDefinition()).toEqual(buildLavoroSocialeDefinition());
    expect(fields.filter((field) => field.type === "grid")).toHaveLength(4);
    expect(fields.every((field) => !field.publicResults)).toBe(true);
    expect(definition.copy.privacyNotice).not.toMatch(/anonim/i);
  });

  it("path 1: employee of a cooperative", () => {
    const logic = expectValidSubmission(definition, {
      ...working,
      ...answer("modalita", "dipendente"),
      ...answer("tipo-realta", "cooperativa"),
      [fieldId("ore-retribuite-previste")]: 38,
      [fieldId("ore-retribuite-effettive")]: 41.5,
    });
    for (const key of ["contratto-dipendente", "ccnl", "livello", "compenso-netto", "ore-in-piu"]) {
      expect(isVisible(logic, key), key).toBe(true);
    }
    for (const key of [
      "realta-principale",
      "modalita-principale",
      "compenso-lordo",
      "ore-volontariato",
    ]) {
      expect(isVisible(logic, key), key).toBe(false);
    }
    expect(logic.requiredFieldIds.has(fieldId("ccnl"))).toBe(false);
  });

  it("path 2: volunteer working alongside paid educators sees the division of work", () => {
    const logic = expectValidSubmission(definition, {
      ...working,
      ...answer("modalita", "volontario"),
      ...answer("con-chi", "retribuiti", "volontari"),
    });
    expect(isVisible(logic, "divisione-volontari")).toBe(true);
    expect(isVisible(logic, "divisione-civile")).toBe(false);
    expect(isVisible(logic, "ore-volontariato")).toBe(true);
    for (const key of [
      "contratto-dipendente",
      "compenso-netto",
      "pagato-abbastanza",
      "ore-in-piu",
    ]) {
      expect(isVisible(logic, key), key).toBe(false);
    }
  });

  it("path 3: self-employed without a defined schedule", () => {
    const logic = expectValidSubmission(definition, {
      ...working,
      ...answer("modalita", "piva"),
      [fieldId("ore-retribuite-previste")]: alternativeId(
        "ore-retribuite-previste",
        "non-definito",
      ),
      [fieldId("ore-retribuite-effettive")]: 25,
    });
    expect(isVisible(logic, "contratto-autonomo")).toBe(true);
    expect(isVisible(logic, "compenso-lordo")).toBe(true);
    expect(isVisible(logic, "compenso-netto")).toBe(false);
  });

  it("path 4: civil service volunteer", () => {
    const logic = expectValidSubmission(definition, {
      ...working,
      ...answer("modalita", "civile"),
      [fieldId("ore-civile-previste")]: 25,
      [fieldId("ore-civile-effettive")]: alternativeId("ore-civile-effettive", "non-stimabile"),
    });
    for (const key of ["ore-civile-previste", "ore-civile-effettive", "assegno-civile"]) {
      expect(isVisible(logic, key), key).toBe(true);
    }
    expect(isVisible(logic, "ore-retribuite-previste")).toBe(false);
  });

  it("path 5: employee who also volunteers picks a main role", () => {
    const logic = expectValidSubmission(definition, {
      ...working,
      ...answer("cosa-fai", "educazione", "assistenza"),
      ...answer("modalita", "dipendente", "volontario"),
    });
    expect(offeredLabels(logic, "attivita-volontariato")).toEqual([
      "Educazione e formazione",
      "Assistenza e cura",
    ]);
    expect(offeredLabels(logic, "modalita-principale")).toEqual([
      "Come lavoratore dipendente",
      "Come volontario",
    ]);
    expect(isVisible(logic, "ore-retribuite-effettive")).toBe(true);
    expect(isVisible(logic, "ore-volontariato")).toBe(true);
    expect(isVisible(logic, "rimborso-spese")).toBe(true);
  });

  it("path 6: several organizations and zones narrow down the main context", () => {
    const logic = expectValidSubmission(definition, {
      ...working,
      ...answer("tipo-realta", "cooperativa", "aps"),
      [fieldId("zone-lavoro")]: [optionId("zone-lavoro", "sacca"), { other: "Carpi" }],
    });
    expect(offeredLabels(logic, "realta-principale")).toEqual([
      "Cooperativa sociale",
      "Associazione di promozione sociale (APS)",
    ]);
    expect(offeredLabels(logic, "zone-principali")).toEqual(["Sacca", "Altra zona o comune"]);
  });

  it("path 7: person who stopped uses past wording and the end year", () => {
    const logic = expectValidSubmission(definition, single("attivita-attuale", "passato"));
    expect(isVisible(logic, "anno-fine")).toBe(true);
    expect(isVisible(logic, "motivi-continuato")).toBe(true);
    expect(isVisible(logic, "motivi-continui")).toBe(false);
  });

  it("path 8: person outside the social sector ends right away", () => {
    const logic = expectValidSubmission(definition, single("attivita-attuale", "mai"));
    expect(logic.endedAtStepIndex).toBe(0);
    expect([...logic.visibleFieldIds]).toEqual([fieldId("attivita-attuale")]);
  });

  it("path 9: going back and changing an answer drops the hidden answers", () => {
    const answers = fillRequired(definition, {
      ...working,
      ...answer("modalita", "dipendente", "volontario"),
      ...answer("con-chi", "retribuiti", "volontari"),
    });
    expect(answers[fieldId("modalita-principale")]).toBeDefined();
    const changed = {
      ...answers,
      ...answer("modalita", "volontario"),
      ...answer("con-chi", "volontari"),
    };
    const normalized = normalizeAnswersForSubmission(definition, changed);
    for (const key of [
      "modalita-principale",
      "attivita-volontariato",
      "contratto-dipendente",
      "ore-retribuite-previste",
      "compenso-netto",
      "divisione-volontari",
    ]) {
      expect(normalized[fieldId(key)], key).toBeUndefined();
    }
    expect(answersSchema.safeParse(fillRequired(definition, normalized)).success).toBe(true);
  });

  it("keeps zero hours numeric and alternatives distinct", () => {
    const base = fillRequired(definition, { ...working, ...answer("modalita", "dipendente") });
    const withHours = (value: unknown) =>
      answersSchema.safeParse({ ...base, [fieldId("ore-retribuite-previste")]: value }).success;
    expect(withHours(0)).toBe(true);
    expect(withHours(12.5)).toBe(true);
    expect(withHours(alternativeId("ore-retribuite-previste", "nonso"))).toBe(true);
    expect(withHours(alternativeId("ore-retribuite-effettive", "non-stimabile"))).toBe(false);
    expect(withHours(169)).toBe(false);
  });

  it("rejects contradictory exclusive answers but keeps real combinations", () => {
    const accepts = (patch: Answers) =>
      answersSchema.safeParse(fillRequired(definition, { ...working, ...patch })).success;
    expect(accepts(answer("con-chi", "solo", "volontari"))).toBe(false);
    expect(accepts(answer("con-chi", "solo"))).toBe(true);
    expect(accepts(answer("risorse", "nessuna", "soldi"))).toBe(false);
    expect(accepts(answer("conflitti-interni", "non-capita", "colleghi"))).toBe(false);
    expect(accepts(answer("formazione", "obbligatori", "facoltativi"))).toBe(true);
    expect(accepts(answer("formazione", "no", "obbligatori"))).toBe(false);
    expect(accepts(answer("istituzioni", "conosco", "non-conosco"))).toBe(false);
    expect(accepts(answer("istituzioni", "riunioni", "segnalo"))).toBe(true);
  });

  it("lets people decline sensitive questions without opening follow-ups", () => {
    const declined = "preferisco-non-rispondere";
    const logic = expectValidSubmission(definition, {
      ...working,
      ...answer("rischi", declined),
      ...answer("conflitti-interni", declined),
      ...answer("conflitti-territorio", declined),
      ...single("eta", declined),
      ...single("titolo-studio", declined),
      ...single("residenza", declined),
    });
    expect(isVisible(logic, "conflitti-interni-temi")).toBe(false);
    expect(isVisible(logic, "conflitti-territorio-temi")).toBe(false);
    expect(isVisible(logic, "zona-residenza")).toBe(false);
    const base = fillRequired(definition, working);
    expect(
      answersSchema.safeParse({ ...base, ...answer("rischi", declined, "stress") }).success,
    ).toBe(false);
  });
});

describe("lavoro sociale contact questionnaire", () => {
  it("path 10a: asks the channel and then only that contact", () => {
    const logic = expectValidSubmission(contactDefinition, {
      ...single("ricontatto", "si"),
      ...single("canale", "email"),
    });
    expect(logic.visibleFieldIds.has(fieldId("email"))).toBe(true);
    expect(logic.visibleFieldIds.has(fieldId("telefono"))).toBe(false);
  });

  it("path 10b: declining contact asks nothing else", () => {
    const logic = expectValidSubmission(contactDefinition, single("ricontatto", "no"));
    for (const key of ["canale", "email", "telefono"]) {
      expect(logic.visibleFieldIds.has(fieldId(key)), key).toBe(false);
    }
  });

  it("is linked from the main questionnaire thank-you page", () => {
    expect(definition.copy.completionCtaHref).toBe("/questionari/lavoro-sociale-modena-contatti");
  });
});

describe("createLavoroSocialeSql", () => {
  it("upserts both questionnaires only while they are untouched drafts", () => {
    const sql = createLavoroSocialeSql();
    expect(sql.startsWith("BEGIN;")).toBe(true);
    expect(sql).toContain("COMMIT;");
    expect(sql.match(/INSERT INTO questionnaires/g)).toHaveLength(2);
    expect(sql.match(/ON CONFLICT \(slug\) DO UPDATE/g)).toHaveLength(2);
    expect(
      sql.match(
        /WHERE questionnaires\.status = 'DRAFT' AND questionnaires\."firstResponseAt" IS NULL;/g,
      ),
    ).toHaveLength(2);
    expect(sql).toContain("dell''ente");
  });
});
