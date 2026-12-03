import { normalizeAnswersForSubmission } from "@/lib/questionnaires/flow";
import {
  createQuestionnaireAnswersSchema,
  questionnaireDefinitionSchema,
} from "@/lib/server/modules/questionnaires/schema/definition";
import { fieldId as v1FieldId } from "@/scripts/questionnaires/lavoro-sociale-modena";
import {
  alternativeId,
  buildLavoroSocialeV2Definition,
  createLavoroSocialeV2Sql,
  fieldId,
  optionId,
} from "@/scripts/questionnaires/lavoro-sociale-modena-v2";

import { expectValidSubmission, fillRequired } from "./questionnaire-fixtures";

import type { Answers } from "./questionnaire-fixtures";
import type { resolveQuestionnaireLogic } from "@/lib/server/modules/questionnaires/schema/definition";

type Logic = ReturnType<typeof resolveQuestionnaireLogic>;

const definition = questionnaireDefinitionSchema.parse(buildLavoroSocialeV2Definition());
const fields = definition.steps.flatMap((step) => step.fields);
const answersSchema = createQuestionnaireAnswersSchema(definition);

function answer(key: string, ...options: string[]) {
  return { [fieldId(key)]: options.map((option) => optionId(key, option)) };
}

function single(key: string, option: string) {
  return { [fieldId(key)]: optionId(key, option) };
}

function visible(logic: Logic, ...keys: string[]) {
  return keys.filter((key) => logic.visibleFieldIds.has(fieldId(key)));
}

const working = single("attivita-attuale", "si");
const payOnly = ["ore-previste", "ore-non-pagate", "compenso", "pagato-abbastanza"];

describe("lavoro sociale a Modena v2", () => {
  it("is a valid single questionnaire that ends with the contact step", () => {
    expect(definition.steps.map((step) => step.title)).toEqual([
      "Che cosa fai e dove lavori",
      "In quali condizioni lavori",
      "Come è organizzato il tuo lavoro",
      "Come vivi il tuo lavoro",
      "Il tuo lavoro e il territorio",
      "Qualcosa su di te",
      "Prima di concludere",
      "Rimaniamo in contatto",
    ]);
    expect(buildLavoroSocialeV2Definition()).toEqual(buildLavoroSocialeV2Definition());
    expect(fields.filter((field) => field.type !== "information")).toHaveLength(43);
    expect(fields.every((field) => !field.publicResults)).toBe(true);
    expect(definition.copy.completionCtaHref).toBe("/");
    expect(fieldId("attivita-attuale")).not.toBe(v1FieldId("attivita-attuale"));
  });

  it("ends right away for people who never worked in the social sector", () => {
    const logic = expectValidSubmission(definition, single("attivita-attuale", "mai"));
    expect(logic.endedAtStepIndex).toBe(0);
    expect([...logic.visibleFieldIds]).toEqual([fieldId("attivita-attuale")]);
  });

  it("keeps people who stopped in the questionnaire", () => {
    const logic = expectValidSubmission(definition, single("attivita-attuale", "smesso-1-3"));
    expect(logic.endedAtStepIndex).toBeNull();
    expect(visible(logic, "cosa-fai", "racconto", "ricontatto")).toHaveLength(3);
  });

  it("asks employees about contract hours, pay and unpaid hours", () => {
    const logic = expectValidSubmission(definition, {
      ...working,
      ...single("situazione", "dipendente-indeterminato"),
      [fieldId("ore-previste")]: 38,
      [fieldId("ore-effettive")]: 40.5,
      [fieldId("ore-non-pagate")]: 0,
    });
    expect(visible(logic, ...payOnly)).toEqual(payOnly);
    expect(visible(logic, "rimborso-spese")).toEqual([]);
  });

  it("asks volunteers about expenses instead of pay", () => {
    const logic = expectValidSubmission(definition, {
      ...working,
      ...single("situazione", "volontariato"),
      [fieldId("ore-effettive")]: alternativeId("ore-effettive", "non-stimabile"),
    });
    expect(visible(logic, ...payOnly)).toEqual([]);
    expect(visible(logic, "rimborso-spese", "ore-effettive")).toEqual([
      "rimborso-spese",
      "ore-effettive",
    ]);
  });

  it("drops pay answers when the situation changes to volunteering", () => {
    const answers = fillRequired(definition, {
      ...working,
      ...single("situazione", "piva"),
      ...single("compenso", "1000-1499"),
    });
    const normalized = normalizeAnswersForSubmission(definition, {
      ...answers,
      ...single("situazione", "volontariato"),
    });
    for (const key of payOnly) expect(normalized[fieldId(key)], key).toBeUndefined();
    expect(answersSchema.safeParse(fillRequired(definition, normalized)).success).toBe(true);
  });

  it("shows the division of work only when both groups are present", () => {
    const logic = expectValidSubmission(definition, {
      ...working,
      ...answer("con-chi", "retribuiti", "civile"),
    });
    expect(visible(logic, "divisione-volontari", "divisione-civile")).toEqual(["divisione-civile"]);
  });

  it("asks what happens when resources run short only after a shortage", () => {
    const enough = expectValidSubmission(definition, {
      ...working,
      ...answer("risorse", "sufficienti"),
    });
    const short = expectValidSubmission(definition, { ...working, ...answer("risorse", "tempo") });
    expect(visible(enough, "risorse-conseguenze")).toEqual([]);
    expect(visible(short, "risorse-conseguenze")).toEqual(["risorse-conseguenze"]);
  });

  it("keeps zero hours numeric and rejects foreign alternatives", () => {
    const base = fillRequired(definition, {
      ...working,
      ...single("situazione", "dipendente-determinato"),
    });
    const accepts = (key: string, value: unknown) =>
      answersSchema.safeParse({ ...base, [fieldId(key)]: value }).success;
    expect(accepts("ore-non-pagate", 0)).toBe(true);
    expect(accepts("ore-non-pagate", alternativeId("ore-non-pagate", "non-concordato"))).toBe(true);
    expect(accepts("ore-previste", alternativeId("ore-effettive", "non-stimabile"))).toBe(false);
  });

  it("rejects contradictory exclusive answers but keeps real combinations", () => {
    const accepts = (patch: Answers) =>
      answersSchema.safeParse(fillRequired(definition, { ...working, ...patch })).success;
    expect(accepts(answer("altre-attivita", "no", "volontariato"))).toBe(false);
    expect(accepts(answer("altre-attivita", "retribuito", "volontariato"))).toBe(true);
    expect(accepts(answer("con-chi", "solo", "volontari"))).toBe(false);
    expect(accepts(answer("risorse", "sufficienti", "soldi"))).toBe(false);
    expect(accepts(answer("formazione", "obbligatori", "per-conto-mio"))).toBe(true);
    expect(accepts(answer("formazione", "no", "obbligatori"))).toBe(false);
    expect(accepts(answer("richieste-extra", "non-capita", "responsabili"))).toBe(false);
    expect(accepts(answer("conflitti", "preferisco-non-rispondere", "colleghi"))).toBe(false);
  });

  it("limits motivations to three answers", () => {
    const accepts = (...keys: string[]) =>
      answersSchema.safeParse(
        fillRequired(definition, { ...working, ...answer("motivazioni", ...keys) }),
      ).success;
    expect(accepts("lavoro", "persone", "valori")).toBe(true);
    expect(accepts("lavoro", "persone", "valori", "territorio")).toBe(false);
  });

  it("collects contacts in the same questionnaire only on request", () => {
    const yes = expectValidSubmission(definition, {
      ...working,
      ...single("ricontatto", "si"),
      ...single("canale", "telefono"),
    });
    const no = expectValidSubmission(definition, { ...working, ...single("ricontatto", "no") });
    expect(visible(yes, "canale", "telefono", "email")).toEqual(["canale", "telefono"]);
    expect(visible(no, "canale", "telefono", "email")).toEqual([]);
  });

  it("upserts one draft questionnaire", () => {
    const sql = createLavoroSocialeV2Sql();
    expect(sql.match(/INSERT INTO questionnaires/g)).toHaveLength(1);
    expect(sql).toContain("'lavoro-sociale-modena-v2',");
    expect(sql).toContain("ON CONFLICT (slug) DO UPDATE");
  });
});
