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
const currentOnly = ["mansioni", "fondi", "contatto-utenti", "soddisfazione", "altre-attivita"];
const withUsers = single("contatto-utenti", "si");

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
      "Con parole tue",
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

  it("warns about names only under questions that ask for stories", () => {
    const warned = fields
      .filter((field) => field.description?.startsWith("Senza nomi"))
      .map((field) => field.id);
    expect(warned).toEqual(
      [
        "racconto-di-piu",
        "racconto-problema",
        "cosa-chiedono",
        "racconto-esperienza",
        "cosa-non-abbiamo-chiesto",
      ].map(fieldId),
    );
  });

  it("opens the work section with a question, not a notice", () => {
    const work = definition.steps.find((step) => step.title === "Il tuo lavoro")!;
    expect(work.fields[0].id).toBe(fieldId("cosa-fai"));
    expect(serialized).not.toMatch(/Da qui in poi|Pensa all’ultimo anno/);
  });

  it("explains how contacts are used before asking for them", () => {
    expect(definition.steps.at(-1)!.fields[0].id).toBe(fieldId("uso-recapito"));
  });

  it("ends right away for people who never worked in the sector", () => {
    const never = expectValidSubmission(definition, single("attivita", "mai"));
    expect(never.endedAtStepIndex).toBe(0);
  });

  it("keeps people who stopped on a short path, asking how long ago", () => {
    const logic = expectValidSubmission(definition, past);
    expect(
      visible(logic, "quanto-tempo-fa", "contratto", "bando", "perche-smesso", "quartiere"),
    ).toHaveLength(5);
    expect(visible(logic, ...currentOnly)).toEqual([]);
  });

  it("walks people working now through every current-work section", () => {
    const logic = expectValidSubmission(definition, {
      ...working,
      ...single("contratto", "indeterminato"),
    });
    expect(visible(logic, ...currentOnly)).toHaveLength(currentOnly.length);
    expect(visible(logic, "quanto-tempo-fa", "perche-smesso")).toEqual([]);
  });

  it("asks only volunteers about insurance", () => {
    const volunteer = expectValidSubmission(definition, {
      ...working,
      ...single("contratto", "volontariato"),
    });
    expect(visible(volunteer, "assicurazione")).toEqual(["assicurazione"]);
    const employee = expectValidSubmission(definition, {
      ...working,
      ...single("contratto", "termine"),
    });
    expect(visible(employee, "assicurazione")).toEqual([]);
  });

  it("asks about membership only to people in a cooperative or an association", () => {
    for (const organization of ["cooperativa", "associazione"]) {
      for (const contract of ["termine", "volontariato", "piva"]) {
        const logic = expectValidSubmission(definition, {
          ...working,
          ...single("contratto", contract),
          ...single("organizzazione", organization),
        });
        expect(visible(logic, "socio")).toEqual(["socio"]);
      }
    }
    for (const organization of ["pubblico", "impresa", "fondazione"]) {
      const logic = expectValidSubmission(definition, {
        ...working,
        ...single("contratto", "termine"),
        ...single("organizzazione", organization),
      });
      expect(visible(logic, "socio")).toEqual([]);
    }
  });

  it("asks people who stopped whether they were members", () => {
    const logic = expectValidSubmission(definition, {
      ...past,
      ...single("organizzazione", "cooperativa"),
    });
    expect(visible(logic, "socio")).toEqual(["socio"]);
  });

  it("asks about extra hours to employees but not to freelancers", () => {
    const employee = expectValidSubmission(definition, {
      ...working,
      ...single("contratto", "indeterminato"),
    });
    expect(visible(employee, "ore-in-piu", "compenso")).toEqual(["ore-in-piu", "compenso"]);
    for (const contract of ["piva", "collaborazione"]) {
      const logic = expectValidSubmission(definition, {
        ...working,
        ...single("contratto", contract),
      });
      expect(visible(logic, "ore-in-piu", "compenso")).toEqual(["compenso"]);
    }
  });

  it("follows up on extra requests, also when there are no clear agreements", () => {
    for (const option of ["spesso", "ogni-tanto", "nessun-accordo"]) {
      const logic = expectValidSubmission(definition, {
        ...working,
        ...single("chiesto-di-piu", option),
      });
      expect(visible(logic, "detto-no", "racconto-di-piu")).toEqual([
        "detto-no",
        "racconto-di-piu",
      ]);
    }
    const never = expectValidSubmission(definition, {
      ...working,
      ...single("chiesto-di-piu", "mai"),
    });
    expect(visible(never, "detto-no", "racconto-di-piu")).toEqual([]);
  });

  it("asks what happened after a no and why people say yes", () => {
    const sometimes = expectValidSubmission(definition, {
      ...working,
      ...single("chiesto-di-piu", "spesso"),
      ...single("detto-no", "a-volte"),
    });
    expect(visible(sometimes, "dopo-il-no", "perche-accettato")).toHaveLength(2);
    const always = expectValidSubmission(definition, {
      ...working,
      ...single("chiesto-di-piu", "spesso"),
      ...single("detto-no", "sempre-accettato"),
    });
    expect(visible(always, "dopo-il-no", "perche-accettato")).toEqual(["perche-accettato"]);
  });

  it("asks whether work would go on without volunteers only when there are some", () => {
    const logic = expectValidSubmission(definition, {
      ...working,
      ...multiple("con-chi", "volontari"),
    });
    expect(visible(logic, "senza-volontari", "quanti")).toHaveLength(2);
    const alone = expectValidSubmission(definition, {
      ...working,
      ...multiple("con-chi", "da-solo"),
    });
    expect(visible(alone, "senza-volontari", "quanti")).toEqual([]);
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

  it("skips questions about users for people who do not meet them", () => {
    const logic = expectValidSubmission(definition, {
      ...working,
      ...single("contatto-utenti", "no"),
    });
    expect(
      visible(
        logic,
        "utenti",
        "richieste-utenti",
        "cosa-chiedono",
        "chi-decide",
        "cambiare-insieme",
      ),
    ).toEqual([]);
  });

  it("asks what users ask for and which public body decides", () => {
    const logic = expectValidSubmission(definition, {
      ...working,
      ...withUsers,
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

  it("limits why people keep going to three answers and what to change to two", () => {
    const tooManyReasons = fillRequired(definition, {
      ...working,
      ...multiple("perche-continui", "reddito", "valori", "piace", "persone"),
    });
    expect(answersSchema.safeParse(tooManyReasons).success).toBe(false);
    const tooManyChanges = fillRequired(definition, {
      ...working,
      ...multiple("cosa-cambieresti", "compenso", "orari", "carico"),
    });
    expect(answersSchema.safeParse(tooManyChanges).success).toBe(false);
    expectValidSubmission(definition, {
      ...working,
      ...multiple("perche-continui", "reddito", "valori", "piace"),
      ...multiple("cosa-cambieresti", "compenso", "orari"),
    });
  });

  it("requires every closed question about work and leaves stories and personal data optional", () => {
    const closed = new Set(["singleChoice", "multipleChoice", "decimal"]);
    const optionalClosed = ["fondi", "senza-volontari"].map(fieldId);
    const aboutYou = definition.steps.find((step) => step.title === "Su di te")!;
    const personal = new Set(aboutYou.fields.map((field) => field.id));
    for (const field of fields) {
      const expected =
        closed.has(field.type) && !optionalClosed.includes(field.id) && !personal.has(field.id);
      expect([field.label, field.required]).toEqual([
        field.label,
        expected || field.type === "email" || field.type === "phone",
      ]);
    }
  });

  it("does not let filter questions be skipped", () => {
    const answers = fillRequired(definition, working);
    delete answers[fieldId("chiesto-di-piu")];
    expect(answersSchema.safeParse(answers).success).toBe(false);
  });

  it("lets members answer that they do not know", () => {
    expectValidSubmission(definition, {
      ...working,
      ...single("organizzazione", "cooperativa"),
      ...single("socio", "non-so"),
    });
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
