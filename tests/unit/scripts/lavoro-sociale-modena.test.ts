import { getQuestionnaireEarlyEnd, getVisibleQuestionnaireSteps } from "@/lib/questionnaires/flow";
import {
  createQuestionnaireAnswersSchema,
  questionnaireDefinitionSchema,
} from "@/lib/server/modules/questionnaires/schema/definition";
import {
  buildLavoroSocialeDefinition,
  createLavoroSocialeSql,
  fieldId,
  LAVORO_SOCIALE_SLUG,
  lavoroSocialeQuestionnaire,
  optionId,
} from "@/scripts/questionnaires/lavoro-sociale-modena";

import { expectValidSubmission, fillRequired } from "./questionnaire-fixtures";

import type { Answers } from "./questionnaire-fixtures";

const definition = questionnaireDefinitionSchema.parse(buildLavoroSocialeDefinition());
const fields = definition.steps.flatMap((step) => step.fields);
const answersSchema = createQuestionnaireAnswersSchema(definition);

function single(key: string, option: string): Answers {
  return { [fieldId(key)]: optionId(key, option) };
}

function multiple(key: string, ...options: string[]): Answers {
  return { [fieldId(key)]: options.map((option) => optionId(key, option)) };
}

function shown(preset: Answers, ...keys: string[]) {
  const logic = expectValidSubmission(definition, preset);
  return keys.filter((key) => logic.visibleFieldIds.has(fieldId(key)));
}

function optionLabels(key: string) {
  const field = fields.find((candidate) => candidate.id === fieldId(key));
  return field && "options" in field ? field.options.map((option) => option.label) : [];
}

const working = single("attivita", "adesso");
const past = single("attivita", "passato");
const employed = { ...working, ...single("contratto", "indeterminato") };

describe("questionario sul lavoro sociale a Modena", () => {
  it("has the agreed title and nine sections", () => {
    expect(lavoroSocialeQuestionnaire.title).toBe("Questionario sul lavoro sociale a Modena");
    expect(definition.steps.map((step) => step.title)).toEqual([
      "Per cominciare",
      "Il tuo lavoro",
      "Orari e retribuzione",
      "Mansioni e decisioni",
      "Risorse e problemi",
      "Colleghi e utenti",
      "Motivazioni e cambiamenti",
      "Su di te",
      "Per concludere",
    ]);
    expect(fields.every((field) => !field.publicResults)).toBe(true);
  });

  it("asks nothing else to people who never worked in the sector", () => {
    const logic = expectValidSubmission(definition, single("attivita", "mai"));
    expect(logic.endedAtStepIndex).toBe(0);
    expect([...logic.visibleFieldIds]).toEqual([fieldId("attivita")]);
  });

  it("closes with a message instead of a submission for people who never worked", () => {
    const early = getQuestionnaireEarlyEnd(definition, single("attivita", "mai"));
    expect(early).toMatchObject({ stepIndex: 0, title: "Grazie per l’interesse" });
    expect(getQuestionnaireEarlyEnd(definition, working)).toBeNull();
  });

  it("asks people who stopped the same questions as people who still work", () => {
    const keys = ["ore-previste", "mansioni", "risorse-bastano", "soddisfazione", "altre-attivita"];
    expect(shown(past, ...keys)).toEqual(keys);
    expect(shown(working, ...keys)).toEqual(keys);
    expect(shown(past, "quanto-tempo-fa", "perche-smesso")).toHaveLength(2);
    expect(shown(working, "quanto-tempo-fa", "perche-smesso")).toEqual([]);
  });

  it("words every question in the past for people who stopped", () => {
    const labelsFor = (preset: Answers) => {
      const answers = fillRequired(definition, preset);
      return new Map(
        getVisibleQuestionnaireSteps(definition, answers)
          .flatMap((step) => step.fields)
          .map((field) => [field.id, field.label]),
      );
    };
    const pay = fieldId("compenso");
    const contract = single("contratto", "indeterminato");
    expect(labelsFor(employed).get(pay)).toBe("Quanto guadagni al mese, all’incirca?");
    expect(labelsFor({ ...past, ...contract }).get(pay)).toBe(
      "Quanto guadagnavi al mese, all’incirca?",
    );
  });

  it("only rewords steps, questions and answers that exist", () => {
    const ids = new Set(
      definition.steps.flatMap((step) => [
        step.id,
        ...step.fields.flatMap((field) => [
          field.id,
          ...("options" in field ? field.options.map((option) => option.id) : []),
          ...("alternatives" in field
            ? (field.alternatives ?? []).map((alternative) => alternative.id)
            : []),
        ]),
      ]),
    );
    const reworded = Object.keys(definition.alternateWording?.texts ?? {});
    expect(reworded.length).toBeGreaterThan(50);
    expect(reworded.filter((id) => !ids.has(id))).toEqual([]);
  });

  it("asks about procurement only where it can apply", () => {
    const organization = (key: string) => ({ ...working, ...single("organizzazione", key) });
    expect(shown(organization("cooperativa"), "appalto", "socio")).toHaveLength(2);
    expect(shown(organization("pubblico"), "appalto", "socio")).toEqual([]);
    expect(shown(organization("per-conto-mio"), "appalto", "dipendenti", "sindacato")).toEqual([]);
  });

  it("asks employees only for contract, role and pay grade, without requiring an answer", () => {
    expect(fields.find((field) => field.id === fieldId("livello"))?.type).toBe("textarea");
    expect(shown(employed, "livello")).toEqual(["livello"]);
    expect(shown({ ...working, ...single("contratto", "piva") }, "livello")).toEqual([]);
    const answers = fillRequired(definition, employed);
    expect(answers[fieldId("livello")]).toBeUndefined();
    expect(answersSchema.safeParse(answers).success).toBe(true);
  });

  it("asks everyone about union membership and requires an answer", () => {
    for (const preset of [working, past]) {
      expect(shown(preset, "iscrizione-sindacato")).toEqual(["iscrizione-sindacato"]);
      const answers = fillRequired(definition, preset);
      delete answers[fieldId("iscrizione-sindacato")];
      expect(answersSchema.safeParse(answers).success).toBe(false);
    }
  });

  it("asks about paid extra hours only when real hours exceed planned ones", () => {
    const hours = (planned: unknown, real: number) => ({
      ...employed,
      [fieldId("ore-previste")]: planned,
      [fieldId("ore-reali")]: real,
    });
    expect(shown(hours(30, 36), "ore-in-piu")).toEqual(["ore-in-piu"]);
    expect(shown(hours(36, 36), "ore-in-piu")).toEqual([]);
    expect(shown(hours(36, 30), "ore-in-piu")).toEqual([]);
  });

  it("asks about work and contacts outside working hours with one question each", () => {
    expect(shown(working, "attivita-fuori-orario", "disconnessione")).toHaveLength(2);
    expect(optionLabels("attivita-fuori-orario")).toContain("Nessuna");
    expect(optionLabels("disconnessione")).toEqual(["Sì", "No", "Dipende", "Non mi contattano"]);
    const contradictory = fillRequired(definition, {
      ...working,
      ...multiple("attivita-fuori-orario", "nessuna", "riunioni"),
    });
    expect(answersSchema.safeParse(contradictory).success).toBe(false);
  });

  it("links refusals to tasks outside the role", () => {
    const beyond = { ...working, ...single("fuori-incarico", "spesso") };
    const followUps = ["quali-cose", "dopo-il-rifiuto", "perche-accettato"];
    expect(shown({ ...beyond, ...single("rifiuto", "a-volte") }, ...followUps)).toEqual(followUps);
    expect(shown({ ...beyond, ...single("rifiuto", "mai") }, ...followUps)).toEqual([
      "quali-cose",
      "perche-accettato",
    ]);
    expect(
      shown({ ...working, ...single("fuori-incarico", "mai") }, "rifiuto", ...followUps),
    ).toEqual([]);
  });

  it("asks what is missing when resources are lacking or it depends", () => {
    const followUps = ["mancato", "come-sopperite"];
    const resources = (answer: string) => ({ ...working, ...single("risorse-bastano", answer) });
    expect(shown(resources("no"), ...followUps)).toEqual(followUps);
    expect(shown(resources("dipende"), ...followUps)).toEqual(followUps);
    expect(shown(resources("si"), ...followUps)).toEqual([]);
    expect(shown(resources("non-so"), ...followUps)).toEqual([]);
  });

  it("asks why and how people talk outside meetings", () => {
    expect(
      shown(
        { ...working, ...multiple("dove-ne-parlate", "informale") },
        "perche-informale",
        "modalita-informale",
      ),
    ).toHaveLength(2);
  });

  it("asks for an example only when something was tried with users", () => {
    const withUsers = { ...working, ...single("contatto-utenti", "si") };
    expect(
      shown({ ...withUsers, ...single("cambiare-insieme", "si") }, "cambiare-insieme-esempio"),
    ).toHaveLength(1);
    expect(
      shown({ ...withUsers, ...single("cambiare-insieme", "no") }, "cambiare-insieme-esempio"),
    ).toEqual([]);
  });

  it("asks about motives and satisfaction with a single open question", () => {
    const motives = definition.steps.find((step) => step.title === "Motivazioni e cambiamenti");
    expect(motives?.fields.map((field) => field.id)).toEqual(
      ["soddisfazione", "perche-lavoro", "cosa-cambieresti"].map(fieldId),
    );
  });

  it("does not limit how many things people would change", () => {
    const changes = multiple("cosa-cambieresti", "compenso", "orari", "carico", "risorse");
    expect(shown({ ...working, ...changes }, "cosa-cambieresti")).toHaveLength(1);
  });

  it("asks for a contact only through the chosen channel", () => {
    const results = { ...past, ...multiple("interessi", "risultati") };
    const contacts = ["canale", "email", "telefono"];
    expect(shown({ ...results, ...single("canale", "email") }, ...contacts)).toEqual([
      "canale",
      "email",
    ]);
    expect(shown({ ...results, ...single("canale", "telefono") }, ...contacts)).toEqual([
      "canale",
      "telefono",
    ]);
    expect(shown({ ...past, ...multiple("interessi", "niente") }, ...contacts)).toEqual([]);
  });

  it("invites people to stay in touch in a warm tone", () => {
    expect(optionLabels("interessi")).toEqual([
      "Fatemi sapere com’è andata l’inchiesta",
      "Facciamo due chiacchiere",
      "Vorrei conoscere altre persone che fanno questo lavoro",
      "Per ora no",
    ]);
  });

  it("requires the education level right after the age from everyone", () => {
    const aboutYou = definition.steps.find((step) => step.title === "Su di te");
    const ids = aboutYou?.fields.map((field) => field.id) ?? [];
    expect(ids.indexOf(fieldId("titolo-di-studio"))).toBe(ids.indexOf(fieldId("eta")) + 1);
    expect(aboutYou?.fields.filter((field) => field.required).map((field) => field.id)).toEqual([
      fieldId("titolo-di-studio"),
    ]);
    for (const preset of [working, past]) {
      const answers = fillRequired(definition, preset);
      delete answers[fieldId("titolo-di-studio")];
      expect(answersSchema.safeParse(answers).success).toBe(false);
    }
  });

  it("offers the same nine zones for work and home, each place in one zone only", () => {
    const labels = (key: string) => {
      const field = fields.find((candidate) => candidate.id === fieldId(key));
      return field && "options" in field ? field.options.map((option) => option.label) : [];
    };
    const home = labels("quartiere");
    const work = labels("zona-attivita");
    expect(home.slice(0, 9)).toEqual(work.slice(0, 9));
    expect(home.slice(9)).toEqual(["Fuori Modena"]);
    expect(work).toHaveLength(9);
    expect(fields.find((field) => field.id === fieldId("zona-attivita"))).toMatchObject({
      allowOther: true,
    });
    for (const place of ["Albareto", "San Cataldo", "Sacca", "San Damaso", "Portile"]) {
      expect(home.filter((label) => label.includes(place))).toHaveLength(1);
    }
    expect(home.find((label) => label.includes("San Cataldo"))).toContain("Modena Ovest");
  });

  it("says that leaving a contact links the answers to the person", () => {
    const contact = fields.find((field) => field.id === fieldId("interessi"));
    expect(contact?.description).toContain("sapremo che le risposte sono tue");
  });

  it("offers to decline an answer only on pay and gender", () => {
    const keys = ["compenso", "assegno", "ritardi", "genere"];
    const declining = fields
      .filter((field) => "options" in field)
      .filter((field) =>
        field.options.some((option) => option.label === "Preferisco non rispondere"),
      )
      .map((field) => field.id);
    expect(declining).toEqual(keys.map(fieldId));
  });

  it("never adds a sentence after yes or no", () => {
    const labels = fields.flatMap((field) =>
      "options" in field ? field.options.map((option) => option.label) : [],
    );
    expect(labels.filter((label) => /^(Sì|No),/.test(label))).toEqual([]);
  });

  it("lists contracts without vague answers", () => {
    expect(optionLabels("contratto")).toContain("Dipendente tramite agenzia");
    expect(optionLabels("contratto").join(" ")).not.toMatch(/non so|Altro|Preferisco/);
  });

  it("promises aggregated results and no publication of open answers", () => {
    expect(definition.copy.introduction).toContain("solo in forma aggregata");
    expect(definition.copy.introduction).toContain("non vengono pubblicate");
    expect(JSON.stringify(lavoroSocialeQuestionnaire)).not.toMatch(/anonim/i);
  });

  it("creates a draft upsert for its own slug", () => {
    const sql = createLavoroSocialeSql();
    expect(sql).toContain(`'${LAVORO_SOCIALE_SLUG}'`);
    expect(sql).toContain("'DRAFT'");
  });
});
