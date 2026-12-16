import {
  createQuestionnaireAnswersSchema,
  questionnaireDefinitionSchema,
} from "@/lib/server/modules/questionnaires/schema/definition";
import {
  buildLavoroSocialeV7Definition,
  createLavoroSocialeV7Sql,
  fieldId,
  LAVORO_SOCIALE_V7_SLUG,
  optionId,
} from "@/scripts/questionnaires/lavoro-sociale-modena-v7";

import { expectValidSubmission, fillRequired } from "./questionnaire-fixtures";

import type { Answers } from "./questionnaire-fixtures";
import type { resolveQuestionnaireLogic } from "@/lib/server/modules/questionnaires/schema/definition";

type Logic = ReturnType<typeof resolveQuestionnaireLogic>;

const definition = questionnaireDefinitionSchema.parse(buildLavoroSocialeV7Definition());
const fields = definition.steps.flatMap((step) => step.fields);
const answersSchema = createQuestionnaireAnswersSchema(definition);
const serialized = JSON.stringify(definition);

function single(key: string, option: string): Answers {
  return { [fieldId(key)]: optionId(key, option) };
}

function multiple(key: string, ...options: string[]): Answers {
  return { [fieldId(key)]: options.map((option) => optionId(key, option)) };
}

function visible(logic: Logic, ...keys: string[]) {
  return keys.filter((key) => logic.visibleFieldIds.has(fieldId(key)));
}

const working = single("attivita", "adesso");
const past = single("attivita", "passato");
const currentOnly = ["mansioni", "fondi", "utenti", "soddisfazione", "altre-attivita"];

describe("lavoro sociale a Modena v7", () => {
  it("is a valid, deterministic questionnaire with tasks before extra requests", () => {
    expect(definition.steps.map((step) => step.title)).toEqual([
      "Per cominciare",
      "Il tuo lavoro",
      "Dove",
      "Perché hai smesso",
      "Tempo e soldi",
      "Compiti e decisioni",
      "Quando ti chiedono di più",
      "Risorse e problemi",
      "Colleghi e utenti",
      "Perché lo fai, cosa cambieresti",
      "Su di te",
      "Le tue domande",
      "Restiamo in contatto",
    ]);
    expect(buildLavoroSocialeV7Definition()).toEqual(buildLavoroSocialeV7Definition());
    expect(fields.every((field) => !field.publicResults)).toBe(true);
  });

  it("uses plain words, offers no WhatsApp and no Instagram consent", () => {
    expect(serialized).not.toMatch(
      /abitant|persone che seguite|utenza|whatsapp|instagram|aggregat|militanza|18 anni|maggiorenn/i,
    );
  });

  it("says answers are only published together and free text is never published", () => {
    expect(definition.copy.introduction).toContain("Mettiamo insieme le risposte di tutti");
    expect(definition.copy.introduction).toContain("resta tra noi");
  });

  it("replaces accountability with duties at the start of the tasks section", () => {
    const tasks = definition.steps.find((step) => step.title === "Compiti e decisioni")!;
    expect(tasks.fields[0].id).toBe(fieldId("mansioni"));
    expect(serialized).not.toContain("rendere conto");
  });

  it("explains how contacts are used before asking for them", () => {
    expect(definition.steps.at(-1)!.fields[0].id).toBe(fieldId("uso-recapito"));
  });

  it("ends right away for people who never worked in the sector", () => {
    const never = expectValidSubmission(definition, single("attivita", "mai"));
    expect(never.endedAtStepIndex).toBe(0);
  });

  it("keeps people who stopped on the v5 path, asking how long ago", () => {
    const logic = expectValidSubmission(definition, past);
    expect(
      visible(
        logic,
        "quanto-tempo-fa",
        "ultima-attivita",
        "contratto",
        "bando",
        "perche-smesso",
        "quartiere",
      ),
    ).toHaveLength(6);
    expect(visible(logic, ...currentOnly, "attivita-attuale")).toEqual([]);
  });

  it("walks people working now through every current-work section", () => {
    const logic = expectValidSubmission(definition, {
      ...working,
      ...single("contratto", "indeterminato"),
    });
    expect(visible(logic, ...currentOnly, "attivita-attuale")).toHaveLength(currentOnly.length + 1);
    expect(visible(logic, "quanto-tempo-fa", "perche-smesso")).toEqual([]);
  });

  it("asks volunteers about insurance and membership", () => {
    const volunteer = expectValidSubmission(definition, {
      ...working,
      ...single("contratto", "volontariato"),
    });
    expect(visible(volunteer, "assicurazione", "socio")).toEqual(["assicurazione", "socio"]);
    const employee = expectValidSubmission(definition, {
      ...working,
      ...single("contratto", "termine"),
    });
    expect(visible(employee, "assicurazione", "socio")).toEqual([]);
  });

  it("asks which union only when there is one", () => {
    const union = expectValidSubmission(definition, { ...working, ...single("sindacato", "si") });
    expect(visible(union, "sindacato-quale")).toEqual(["sindacato-quale"]);
  });

  it("asks what is missing only when resources are not enough", () => {
    const depends = expectValidSubmission(definition, {
      ...working,
      ...single("risorse-bastano", "dipende"),
    });
    expect(visible(depends, "mancato", "come-tirato-avanti")).toEqual([]);
    const no = expectValidSubmission(definition, {
      ...working,
      ...single("risorse-bastano", "no"),
    });
    expect(visible(no, "mancato", "come-tirato-avanti")).toHaveLength(2);
  });

  it("asks why only for informal talks and a story unless nothing was done", () => {
    const informal = expectValidSubmission(definition, {
      ...working,
      ...multiple("dove-ne-parlate", "informale"),
    });
    expect(visible(informal, "perche-informale", "racconto-problema")).toHaveLength(2);
    const meeting = expectValidSubmission(definition, {
      ...working,
      ...multiple("dove-ne-parlate", "equipe"),
    });
    expect(visible(meeting, "perche-informale", "racconto-problema")).toEqual([
      "racconto-problema",
    ]);
    const nothing = expectValidSubmission(definition, {
      ...working,
      ...multiple("dove-ne-parlate", "niente"),
    });
    expect(visible(nothing, "perche-informale", "racconto-problema")).toEqual([]);
  });

  it("asks what users ask for and which public body decides", () => {
    const logic = expectValidSubmission(definition, {
      ...working,
      ...single("richieste-utenti", "spesso"),
      ...multiple("chi-decide", "ente-pubblico", "gruppo"),
    });
    expect(visible(logic, "cosa-chiedono", "chi-decide", "ente-quale")).toHaveLength(3);
  });

  it("asks why for every satisfaction answer", () => {
    for (const option of ["si", "in-parte", "no"]) {
      const logic = expectValidSubmission(definition, {
        ...working,
        ...single("soddisfazione", option),
      });
      expect(visible(logic, "perche-soddisfazione")).toEqual(["perche-soddisfazione"]);
    }
  });

  it("asks for an e-mail to send results and lets people choose phone for a talk", () => {
    const results = expectValidSubmission(definition, {
      ...past,
      ...multiple("interessi", "risultati"),
    });
    expect(visible(results, "canale", "email", "telefono")).toEqual(["email"]);
    const talk = expectValidSubmission(definition, {
      ...past,
      ...multiple("interessi", "incontro"),
      ...single("canale", "telefono"),
    });
    expect(visible(talk, "canale", "email", "telefono")).toEqual(["canale", "telefono"]);
  });

  it("rejects an exclusive option combined with another answer", () => {
    const answers = fillRequired(definition, {
      ...working,
      ...multiple("fondi", "non-so", "comune"),
    });
    expect(answersSchema.safeParse(answers).success).toBe(false);
  });

  it("creates a draft upsert for its own slug", () => {
    const sql = createLavoroSocialeV7Sql();
    expect(sql).toContain(`'${LAVORO_SOCIALE_V7_SLUG}'`);
    expect(sql).toContain("'DRAFT'");
  });
});
