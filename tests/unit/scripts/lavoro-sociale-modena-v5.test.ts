import { getEstimatedMinutes } from "@/lib/questionnaires/flow";
import {
  createQuestionnaireAnswersSchema,
  questionnaireDefinitionSchema,
} from "@/lib/server/modules/questionnaires/schema/definition";
import {
  buildLavoroSocialeV5Definition,
  createLavoroSocialeV5Sql,
  fieldId,
  LAVORO_SOCIALE_V5_SLUG,
  optionId,
} from "@/scripts/questionnaires/lavoro-sociale-modena-v5";

import { expectValidSubmission, fillRequired } from "./questionnaire-fixtures";

import type { Answers } from "./questionnaire-fixtures";
import type { resolveQuestionnaireLogic } from "@/lib/server/modules/questionnaires/schema/definition";

type Logic = ReturnType<typeof resolveQuestionnaireLogic>;

const definition = questionnaireDefinitionSchema.parse(buildLavoroSocialeV5Definition());
const fields = definition.steps.flatMap((step) => step.fields);
const answersSchema = createQuestionnaireAnswersSchema(definition);

function single(key: string, option: string): Answers {
  return { [fieldId(key)]: optionId(key, option) };
}

function multiple(key: string, ...options: string[]): Answers {
  return { [fieldId(key)]: options.map((option) => optionId(key, option)) };
}

function visible(logic: Logic, ...keys: string[]) {
  return keys.filter((key) => logic.visibleFieldIds.has(fieldId(key)));
}

const adult = single("maggiorenne", "si");
const working = { ...adult, ...single("attivita", "adesso") };
const stopped = { ...adult, ...single("attivita", "smesso-recente") };
const currentOnly = [
  "ore-previste",
  "carico-normale",
  "formazione",
  "come-sai-decisioni",
  "perche-continui",
];

describe("lavoro sociale a Modena v5", () => {
  it("is a valid, deterministic questionnaire with thirteen sections", () => {
    expect(definition.steps.map((step) => step.title)).toEqual([
      "Per cominciare",
      "La tua attività",
      "Dove",
      "Perché hai smesso",
      "Tempo e soldi",
      "Quando ti chiedono di più",
      "Compiti e decisioni",
      "Risorse e problemi",
      "Colleghi e persone che seguite",
      "Perché lo fai, cosa cambieresti",
      "Su di te",
      "Le tue domande",
      "Restiamo in contatto",
    ]);
    expect(buildLavoroSocialeV5Definition()).toEqual(buildLavoroSocialeV5Definition());
    expect(fields.filter((field) => field.type !== "information")).toHaveLength(50);
    expect(fields.every((field) => !field.publicResults)).toBe(true);
    expect(getEstimatedMinutes(definition)).toBeLessThanOrEqual(12);
  });

  it("speaks of the people served, never of inhabitants", () => {
    expect(JSON.stringify(definition)).not.toMatch(/abitant/i);
  });

  it("ends right away for minors and for people who never worked in the sector", () => {
    const minor = expectValidSubmission(definition, single("maggiorenne", "no"));
    expect(minor.endedAtStepIndex).toBe(0);
    expect([...minor.visibleFieldIds]).toEqual([fieldId("maggiorenne")]);

    const never = expectValidSubmission(definition, { ...adult, ...single("attivita", "mai") });
    expect(never.endedAtStepIndex).toBe(0);
  });

  it("asks people who stopped why, and skips the current-work sections", () => {
    const logic = expectValidSubmission(definition, stopped);
    expect(
      visible(logic, "ultima-attivita", "perche-smesso", "dove-abiti", "interessi"),
    ).toHaveLength(4);
    expect(visible(logic, ...currentOnly, "altre-attivita")).toEqual([]);
  });

  it("walks people working now through every current-work section", () => {
    const logic = expectValidSubmission(definition, {
      ...working,
      ...single("contratto", "indeterminato"),
    });
    expect(visible(logic, ...currentOnly)).toEqual(currentOnly);
    expect(visible(logic, "perche-smesso", "ultima-attivita")).toEqual([]);
  });

  it("asks about pay by contract", () => {
    const employee = expectValidSubmission(definition, {
      ...working,
      ...single("contratto", "indeterminato"),
    });
    expect(
      visible(employee, "compenso", "ore-in-piu", "ritardi", "assegno", "organizzazione-tempo"),
    ).toEqual(["compenso", "ore-in-piu", "ritardi"]);

    const volunteer = expectValidSubmission(definition, {
      ...working,
      ...single("contratto", "volontariato"),
    });
    expect(visible(volunteer, "compenso", "ore-in-piu", "ritardi", "organizzazione-tempo")).toEqual(
      ["organizzazione-tempo"],
    );

    const civil = expectValidSubmission(definition, {
      ...working,
      ...single("contratto", "civile"),
    });
    expect(visible(civil, "assegno", "compenso", "organizzazione-tempo")).toEqual([
      "assegno",
      "organizzazione-tempo",
    ]);
  });

  it("follows up both refusals and acceptances when people sometimes said no", () => {
    const logic = expectValidSubmission(definition, {
      ...working,
      ...single("chiesto-di-piu", "spesso"),
      ...single("detto-no", "a-volte"),
    });
    expect(visible(logic, "dopo-il-no", "perche-accettato", "racconto-di-piu")).toHaveLength(3);
  });

  it("asks for a story only when people faced a problem together", () => {
    const together = expectValidSubmission(definition, {
      ...working,
      ...multiple("problemi", "assemblea"),
    });
    expect(visible(together, "racconto-problema")).toEqual(["racconto-problema"]);

    const alone = expectValidSubmission(definition, {
      ...working,
      ...multiple("problemi", "ognuno"),
    });
    expect(visible(alone, "racconto-problema")).toEqual([]);
  });

  it("asks for an e-mail to send results and lets people choose phone for a talk", () => {
    const results = expectValidSubmission(definition, {
      ...stopped,
      ...multiple("interessi", "risultati"),
    });
    expect(visible(results, "canale", "email", "telefono")).toEqual(["email"]);

    const talk = expectValidSubmission(definition, {
      ...stopped,
      ...multiple("interessi", "chiacchierata"),
      ...single("canale", "telefono"),
    });
    expect(visible(talk, "canale", "email", "telefono")).toEqual(["canale", "telefono"]);

    const nothing = expectValidSubmission(definition, {
      ...stopped,
      ...multiple("interessi", "niente"),
    });
    expect(visible(nothing, "canale", "email", "telefono", "uso-recapito")).toEqual([]);
  });

  it("offers no WhatsApp channel", () => {
    expect(JSON.stringify(definition)).not.toMatch(/whatsapp/i);
  });

  it("rejects an exclusive option combined with another answer", () => {
    const answers = fillRequired(definition, {
      ...working,
      ...multiple("interessi", "niente", "risultati"),
    });
    expect(answersSchema.safeParse(answers).success).toBe(false);
  });

  it("creates a draft upsert for its own slug", () => {
    const sql = createLavoroSocialeV5Sql();
    expect(sql).toContain(`'${LAVORO_SOCIALE_V5_SLUG}'`);
    expect(sql).toContain("'DRAFT'");
  });
});
