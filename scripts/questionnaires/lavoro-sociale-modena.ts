import { pathToFileURL } from "node:url";

import {
  allOf,
  baseCopy,
  createDescriptionRich,
  createQuestionnaireBuilder,
  createQuestionnaireUpsertSql,
} from "./builder.ts";

import type { ChoiceSettings, Field, OptionEntry, Rule, Step } from "./builder.ts";

export const LAVORO_SOCIALE_SLUG = "lavoro-sociale-modena";

const {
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
} = createQuestionnaireBuilder("middleware:lavoro-sociale-modena-v8");

export { fieldId, optionId };

const NO_NAMES = "Senza nomi né dettagli che facciano riconoscere qualcuno.";
const MANY_ANSWERS = "Puoi scegliere più risposte.";
const NO_ANSWER: OptionEntry = ["preferisco-non-rispondere", "Preferisco non rispondere"];
const DONT_KNOW: OptionEntry = ["non-so", "Non lo so"];
const YES_NO: readonly OptionEntry[] = [
  ["si", "Sì"],
  ["no", "No"],
];
const FREQUENCY: readonly OptionEntry[] = [
  ["spesso", "Spesso"],
  ["ogni-tanto", "Ogni tanto"],
  ["mai", "Mai"],
];

const EMPLOYED = ["indeterminato", "termine", "agenzia"];
const PAID = [...EMPLOYED, "collaborazione", "piva", "nero"];
const ALLOWANCE = ["civile", "tirocinio"];

const inThePast = isOneOf("attivita", "passato");
const everWorked = isOneOf("attivita", "adesso", "passato");

const zones: readonly OptionEntry[] = [
  ["centro", "Centro storico"],
  ["crocetta", "Crocetta – Sacca – Sant’Anna – Torrazzi – Modena Nord"],
  ["san-lazzaro", "San Lazzaro – Modena Est"],
  ["buon-pastore", "Buon Pastore – Sant’Agnese – Morane – Vaciglio"],
  [
    "san-faustino",
    "San Faustino – Saliceta San Giuliano – Villaggio Giardino – Villaggio Artigiano",
  ],
  ["madonnina", "San Cataldo – Madonnina – Modena Ovest"],
  ["albareto", "Frazioni a nord: Albareto, Ganaceto, Lesignana, Villanova, San Pancrazio"],
  [
    "baggiovara",
    "Frazioni a ovest e sud-ovest: Cittanova, Marzaglia, Cognento, Baggiovara, Tre Olmi",
  ],
  ["san-damaso", "Frazioni a sud: San Damaso, San Donnino, Portile, Paganine, Collegara"],
];

const decisionAreas: readonly OptionEntry[] = [
  ["orari", "Orari e turni"],
  ["chi-fa-cosa", "Divisione dei compiti"],
  ["organizzazione", "Organizzazione delle attività"],
  ["obiettivi", "Obiettivi"],
  ["richieste", "Risposte alle richieste degli utenti"],
  ["soldi", "Uso delle risorse economiche"],
  ["continuita", "Continuazione o chiusura di un’attività"],
  ["niente", "Niente"],
];

function openQuestion(key: string, label: string, maxLength: number, visibleWhen?: Rule) {
  return text(key, label, maxLength, { visibleWhen });
}

function story(key: string, label: string, maxLength: number, visibleWhen?: Rule) {
  return text(key, label, maxLength, { description: NO_NAMES, visibleWhen });
}

function pick(
  key: string,
  label: string,
  entries: readonly OptionEntry[],
  settings: ChoiceSettings = {},
) {
  return multiple(key, label, entries, {
    description: MANY_ANSWERS,
    other: "Altro",
    ordered: true,
    ...settings,
  });
}

function choose(
  key: string,
  label: string,
  entries: readonly OptionEntry[],
  settings: ChoiceSettings = {},
) {
  return single(key, label, entries, { other: "Altro", ordered: true, ...settings });
}

function scale(
  key: string,
  label: string,
  entries: readonly OptionEntry[],
  settings: ChoiceSettings = {},
) {
  return single(key, label, entries, { ordered: true, ...settings });
}

function optional(field: Field): Field {
  return { ...field, required: false };
}

function startSection(): Step {
  return {
    id: stepId("per-cominciare"),
    title: "Per cominciare",
    endWhen: isOneOf("attivita", "mai"),
    fields: [
      scale(
        "attivita",
        "Lavori nel sociale a Modena?",
        [
          ["adesso", "Sì"],
          ["passato", "In passato"],
          ["mai", "No"],
        ],
        { description: "Vale anche per il volontariato, il servizio civile e il tirocinio." },
      ),
      scale(
        "quanto-tempo-fa",
        "Da quanto hai smesso?",
        [
          ["meno-1", "Meno di un anno"],
          ["1-3", "Da 1 a 3 anni"],
          ["oltre-3", "Più di 3 anni"],
        ],
        { visibleWhen: inThePast },
      ),
      pick(
        "perche-smesso",
        "Perché hai smesso?",
        [
          ["fine-contratto", "Fine del progetto o del contratto"],
          ["compenso", "Retribuzione troppo bassa"],
          ["orari", "Orari"],
          ["carico", "Carico di lavoro eccessivo"],
          ["salute", "Stress o problemi di salute"],
          ["disaccordi", "Contrasti con responsabili o colleghi"],
          ["altro-lavoro", "Un altro lavoro"],
          ["cura", "Impegni familiari o di cura"],
          ["studi", "Fine degli studi"],
          ["pensione", "Pensione"],
          ["scelta", "Scelta personale"],
        ],
        { visibleWhen: inThePast },
      ),
      choose(
        "organizzazione",
        "Per quale tipo di ente lavori?",
        [
          ["cooperativa", "Cooperativa sociale"],
          ["associazione", "Associazione"],
          ["fondazione", "Fondazione"],
          ["pubblico", "Ente pubblico"],
          ["religiosa", "Parrocchia o ente religioso"],
          ["impresa", "Impresa privata"],
          ["informale", "Gruppo informale"],
          ["per-conto-mio", "Nessuno, lavoro in autonomia"],
        ],
        { visibleWhen: everWorked },
      ),
      scale("socio", "Fai parte dei soci?", [...YES_NO, DONT_KNOW], {
        visibleWhen: isOneOf("organizzazione", "cooperativa", "associazione"),
      }),
      scale("appalto", "Lavori in appalto?", [...YES_NO, DONT_KNOW], {
        description: "Per esempio, il servizio è di un ente pubblico ma lo gestisce un altro ente.",
        visibleWhen: isNoneOf("organizzazione", "pubblico", "informale", "per-conto-mio"),
      }),
      multiple(
        "zona-attivita",
        "In quale zona lavori?",
        [...zones, ["tutta-la-citta", "In tutta la città"]],
        {
          description: MANY_ANSWERS,
          exclusive: ["tutta-la-citta"],
          ordered: true,
          visibleWhen: everWorked,
        },
      ),
    ],
  };
}

function activitySection(): Step {
  return {
    id: stepId("il-tuo-lavoro"),
    title: "Il tuo lavoro",
    fields: [
      pick("cosa-fai", "Di cosa ti occupi?", [
        ["educazione", "Educazione e formazione"],
        ["cura", "Assistenza e cura"],
        ["ascolto", "Ascolto, accoglienza e orientamento"],
        ["mediazione", "Mediazione linguistica e culturale"],
        ["strada", "Lavoro di strada e aiuti materiali"],
        ["cultura", "Cultura, sport e aggregazione"],
        ["spazi", "Gestione di spazi"],
        ["coordinamento", "Coordinamento e progettazione"],
        ["amministrazione", "Amministrazione e comunicazione"],
        ["logistica", "Pulizie, manutenzione e logistica"],
      ]),
      scale("contratto", "Con quale contratto lavori?", [
        ["indeterminato", "Dipendente a tempo indeterminato"],
        ["termine", "Dipendente a termine"],
        ["agenzia", "Dipendente tramite agenzia"],
        ["collaborazione", "Collaborazione o prestazione occasionale"],
        ["piva", "Partita IVA"],
        ["nero", "Senza contratto, in nero"],
        ["volontariato", "Volontariato"],
        ["civile", "Servizio civile"],
        ["tirocinio", "Tirocinio o stage"],
      ]),
      text("livello", "Che contratto hai, e con quale inquadramento e livello?", 500, {
        description:
          "Per esempio: contratto delle cooperative sociali, educatrice, livello D2. Lo trovi in busta paga.",
        visibleWhen: isOneOf("contratto", ...EMPLOYED),
      }),
      scale("assicurazione", "Hai un’assicurazione?", [...YES_NO, DONT_KNOW], {
        description: "Quella che copre chi fa volontariato.",
        visibleWhen: isOneOf("contratto", "volontariato"),
      }),
      scale(
        "dipendenti",
        "Quanti dipendenti ha l’organizzazione?",
        [
          ["nessuno", "Nessuno"],
          ["1-15", "Da 1 a 15"],
          ["16-50", "Da 16 a 50"],
          ["51-250", "Da 51 a 250"],
          ["oltre-250", "Più di 250"],
          DONT_KNOW,
        ],
        { visibleWhen: isNoneOf("organizzazione", "informale", "per-conto-mio") },
      ),
      scale(
        "sindacato",
        "Nel tuo posto di lavoro è presente un sindacato?",
        [...YES_NO, DONT_KNOW],
        { visibleWhen: isNoneOf("organizzazione", "per-conto-mio") },
      ),
      scale("iscrizione-sindacato", "Sei iscritto o iscritta a un sindacato?", YES_NO),
    ],
  };
}

function hoursAndPaySection(): Step {
  return {
    id: stepId("orari-e-retribuzione"),
    title: "Orari e retribuzione",
    description: "Pensa a una settimana normale.",
    fields: [
      decimal("ore-previste", "Quante ore a settimana sono previste?", [
        ["nessun-orario", "Non ho ore fissate"],
      ]),
      decimal("ore-reali", "Quante ore a settimana lavori davvero?", [], {
        description: "Conta anche riunioni, messaggi, preparazione e spostamenti.",
      }),
      choose(
        "organizzazione-tempo",
        "Come organizzi il tuo tempo?",
        [
          ["turni", "Giorni fissi o turni"],
          ["regolare", "Con regolarità, ma senza orari fissi"],
          ["disponibilita", "In base alla mia disponibilità"],
        ],
        { visibleWhen: isOneOf("contratto", "volontariato", ...ALLOWANCE) },
      ),
      scale(
        "ore-in-piu",
        "Quante delle ore in più vengono pagate o recuperate?",
        [
          ["tutte", "Tutte"],
          ["in-parte", "Solo una parte"],
          ["nessuna", "Nessuna"],
        ],
        {
          visibleWhen: allOf(isOneOf("contratto", ...EMPLOYED, "nero", ...ALLOWANCE), {
            fieldId: fieldId("ore-reali"),
            operator: "greaterThanField",
            value: fieldId("ore-previste"),
          }),
        },
      ),
      pick(
        "attivita-fuori-orario",
        "Quali attività svolgi fuori dall’orario?",
        [
          ["messaggi", "Messaggi, e-mail e telefonate"],
          ["riunioni", "Riunioni"],
          ["preparazione", "Preparazione delle attività"],
          ["documenti", "Relazioni e documenti"],
          ["eventi", "Eventi e iniziative"],
          ["sostituzioni", "Sostituzioni ed emergenze"],
          ["nessuna", "Nessuna"],
        ],
        { exclusive: ["nessuna"] },
      ),
      scale("disconnessione", "Se ti contattano fuori dall’orario, puoi non rispondere?", [
        ...YES_NO,
        ["dipende", "Dipende"],
        ["non-contattano", "Non mi contattano"],
      ]),
      scale(
        "compenso",
        "Quanto guadagni al mese, all’incirca?",
        [
          ["meno-500", "Meno di 500 €"],
          ["500-999", "500–999 €"],
          ["1000-1499", "1.000–1.499 €"],
          ["1500-1999", "1.500–1.999 €"],
          ["2000-oltre", "2.000 € o più"],
          NO_ANSWER,
        ],
        {
          description: "Indica la cifra netta.",
          visibleWhen: isOneOf("contratto", ...PAID),
        },
      ),
      scale(
        "assegno",
        "Quanto ricevi al mese, tra assegno e rimborsi?",
        [
          ["niente", "Niente"],
          ["meno-500", "Meno di 500 €"],
          ["500-999", "500–999 €"],
          ["1000-oltre", "1.000 € o più"],
          NO_ANSWER,
        ],
        { visibleWhen: isOneOf("contratto", ...ALLOWANCE) },
      ),
      scale(
        "ritardi",
        "Come arrivano i pagamenti?",
        [
          ["puntuali", "Puntuali"],
          ["ritardo", "In ritardo"],
          ["arretrati", "Ho ancora pagamenti arretrati"],
          NO_ANSWER,
        ],
        { visibleWhen: isOneOf("contratto", ...PAID, ...ALLOWANCE) },
      ),
    ],
  };
}

function tasksSection(): Step {
  const beyondRole = isOneOf("fuori-incarico", "spesso", "ogni-tanto", "non-chiaro");
  return {
    id: stepId("mansioni-e-decisioni"),
    title: "Mansioni e decisioni",
    fields: [
      pick("mansioni", "Quali sono le tue mansioni?", [
        ["utenti", "Lavoro diretto con gli utenti"],
        ["preparare", "Preparazione delle attività"],
        ["riunioni", "Riunioni"],
        ["documenti", "Relazioni e documenti"],
        ["turni", "Organizzazione di turni e persone"],
        ["fondi", "Ricerca di fondi e bandi"],
        ["comunicazione", "Comunicazione"],
        ["pulizie", "Pulizia e sistemazione degli spazi"],
      ]),
      pick(
        "con-chi",
        "Con chi lavori?",
        [
          ["dipendenti", "Dipendenti"],
          ["collaborazioni", "Collaboratori"],
          ["appalto", "Personale in appalto"],
          ["volontari", "Volontari"],
          ["civile", "Persone in servizio civile"],
          ["tirocinanti", "Tirocinanti"],
          ["nessuno", "Nessuno"],
        ],
        { exclusive: ["nessuno"] },
      ),
      scale(
        "quanti",
        "Quante persone ci sono nella tua équipe, contando anche te?",
        [
          ["2-5", "Da 2 a 5"],
          ["6-15", "Da 6 a 15"],
          ["oltre-15", "Più di 15"],
          ["nessuna-equipe", "Non ho un’équipe"],
        ],
        {
          visibleWhen: includesAny(
            "con-chi",
            "dipendenti",
            "collaborazioni",
            "appalto",
            "volontari",
            "civile",
            "tirocinanti",
            "altro",
          ),
        },
      ),
      scale(
        "senza-volontari",
        "Secondo te, come andrebbe avanti l’attività senza volontari?",
        [
          ["come-adesso", "Come adesso"],
          ["di-meno", "In forma ridotta"],
          ["si-fermerebbe", "Si fermerebbe"],
          DONT_KNOW,
        ],
        { required: false, visibleWhen: includesAny("con-chi", "volontari") },
      ),
      scale("fuori-incarico", "Senti di svolgere mansioni che non ti competono?", [
        ...FREQUENCY,
        ["non-chiaro", "Non è chiaro quali mi competano"],
      ]),
      story("quali-cose", "Potresti farci un esempio?", 600, beyondRole),
      scale(
        "rifiuto",
        "Rifiuti le mansioni che non ti competono?",
        [
          ["sempre", "Sempre"],
          ["a-volte", "A volte"],
          ["mai", "Mai"],
        ],
        { visibleWhen: beyondRole },
      ),
      pick(
        "dopo-il-rifiuto",
        "Che cosa è successo l’ultima volta che hai rifiutato?",
        [
          ["niente", "Niente di particolare"],
          ["altri", "Se ne è occupato qualcun altro"],
          ["rinviata", "L’attività è stata rinviata o ridotta"],
          ["tensioni", "Ci sono state tensioni"],
        ],
        { exclusive: ["niente"], visibleWhen: isOneOf("rifiuto", "sempre", "a-volte") },
      ),
      pick(
        "perche-accettato",
        "Quando accetti, per quale motivo lo fai?",
        [
          ["interesse", "Mi interessa"],
          ["straordinari", "Gli straordinari sono pagati"],
          ["utenti", "Non voglio lasciare soli gli utenti"],
          ["colleghi", "Non voglio far ricadere il lavoro sui colleghi"],
          ["conseguenze", "Temo le conseguenze di un rifiuto"],
        ],
        { visibleWhen: isOneOf("rifiuto", "a-volte", "mai") },
      ),
      choose("formazione", "Quale formazione hai ricevuto per il tuo lavoro?", [
        ["pagata", "Pagata e in orario di lavoro"],
        ["a-mie-spese", "Nel mio tempo libero o a mie spese"],
        ["nessuna", "Nessuna"],
      ]),
      pick("decidi", "Tu e la tua équipe, su cosa avete potere decisionale?", decisionAreas, {
        exclusive: ["niente"],
      }),
      choose(
        "come-sai-decisioni",
        "Come vieni a conoscenza delle decisioni che riguardano il tuo lavoro?",
        [
          ["prima-insieme", "Ne discutiamo prima, insieme"],
          ["comunicate-prima", "Mi vengono comunicate in anticipo"],
          ["a-cose-fatte", "Mi vengono comunicate a cose fatte"],
          ["non-comunicate", "Non mi vengono comunicate"],
        ],
      ),
    ],
  };
}

function resourcesSection(): Step {
  const lacking = isOneOf("risorse-bastano", "no", "dipende");
  const informal = includesAny("dove-ne-parlate", "informale");
  return {
    id: stepId("risorse-e-problemi"),
    title: "Risorse e problemi",
    description: "Pensa alla tua équipe, o alle persone con cui lavori ogni giorno.",
    fields: [
      pick(
        "fondi",
        "Se lo sai, potresti indicarci da dove arrivano i finanziamenti?",
        [
          ["comune", "Comune"],
          ["ausl", "Azienda sanitaria (Ausl)"],
          ["regione", "Regione"],
          ["stato", "Stato"],
          ["europa", "Unione europea"],
          ["fondazioni", "Fondazioni"],
          ["donazioni", "Donazioni"],
          ["utenti", "Rette o quote pagate dagli utenti"],
          DONT_KNOW,
        ],
        { exclusive: [DONT_KNOW[0]], required: false },
      ),
      scale("risorse-bastano", "Avete le risorse necessarie per lavorare bene?", [
        ...YES_NO,
        ["dipende", "Dipende"],
        DONT_KNOW,
      ]),
      pick(
        "mancato",
        "Che cosa vi manca?",
        [
          ["personale", "Personale"],
          ["volontari", "Volontari"],
          ["tempo", "Tempo"],
          ["finanziamenti", "Finanziamenti"],
          ["spazi", "Spazi"],
          ["materiali", "Materiali"],
          ["formazione", "Formazione"],
          ["burocrazia", "Supporto con la burocrazia"],
        ],
        { visibleWhen: lacking },
      ),
      pick(
        "come-sopperite",
        "Come sopperite alle mancanze?",
        [
          ["ore-gratis", "Con ore in più non pagate"],
          ["soldi-nostri", "Con i nostri soldi"],
          ["riorganizzazione", "Riorganizzando il lavoro"],
          ["fatto-meno", "Riducendo o rinviando le attività"],
          ["ottenuto", "Chiedendo e ottenendo altre risorse"],
          ["niente", "Non riusciamo a sopperire"],
        ],
        { exclusive: ["niente"], visibleWhen: lacking },
      ),
      pick(
        "dove-ne-parlate",
        "Quando c’è un problema, dove ne parlate?",
        [
          ["equipe", "In riunione d’équipe"],
          ["sindacato", "Con il sindacato"],
          ["responsabile", "Con un responsabile"],
          ["personale", "Con l’ufficio del personale"],
          ["informale", "Tra colleghi, fuori dalle riunioni"],
          ["niente", "Da nessuna parte"],
        ],
        { exclusive: ["niente"] },
      ),
      openQuestion(
        "perche-informale",
        "Potresti dirci perché ne parlate fuori dalle riunioni?",
        400,
        informal,
      ),
      pick(
        "modalita-informale",
        "In che modalità?",
        [
          ["persona", "Di persona, durante il lavoro"],
          ["fuori-lavoro", "Di persona, fuori dal lavoro"],
          ["chat", "In chat o al telefono"],
          ["assemblee", "In assemblee organizzate da noi"],
        ],
        { visibleWhen: informal },
      ),
      story(
        "racconto-problema",
        "Potresti raccontarci un problema che avete affrontato insieme?",
        600,
        includesAny(
          "dove-ne-parlate",
          "equipe",
          "sindacato",
          "responsabile",
          "personale",
          "informale",
          "altro",
        ),
      ),
    ],
  };
}

function peopleSection(): Step {
  const withUsers = isOneOf("contatto-utenti", "si");
  const askedBeyond = isOneOf("richieste-utenti", "spesso", "ogni-tanto");
  return {
    id: stepId("colleghi-e-utenti"),
    title: "Colleghi e utenti",
    fields: [
      scale("altre-realta", "Ti confronti con chi fa il tuo lavoro in altri enti?", [
        ["spesso", "Spesso"],
        ["ogni-tanto", "Ogni tanto"],
        ["mai-conosco", "Mai, ma conosco qualcuno"],
        ["mai-nessuno", "Non conosco nessuno"],
      ]),
      scale("contatto-utenti", "Lavori a contatto con gli utenti?", YES_NO),
      openQuestion("utenti", "Potresti dirci con quali utenti lavori?", 400, withUsers),
      scale(
        "richieste-utenti",
        "Gli utenti ti fanno richieste che vanno oltre il servizio previsto?",
        FREQUENCY,
        { visibleWhen: withUsers },
      ),
      story("cosa-chiedono", "Potresti descriverci che cosa ti chiedono?", 400, askedBeyond),
      pick(
        "chi-decide",
        "Chi decide come rispondere a queste richieste?",
        [
          ["io", "Io"],
          ["gruppo", "L’équipe"],
          ["responsabile", "Un responsabile o la direzione"],
          ["ente-pubblico", "Un ente pubblico"],
          ["regole", "Le regole del progetto"],
          ["insieme", "L’équipe insieme agli utenti"],
          ["nessuno", "Nessuno, restano in sospeso"],
          DONT_KNOW,
        ],
        { exclusive: ["nessuno", DONT_KNOW[0]], visibleWhen: askedBeyond },
      ),
      text("ente-quale", "Potresti indicarci quale ente?", 200, {
        visibleWhen: includesAny("chi-decide", "ente-pubblico"),
      }),
      scale(
        "cambiare-insieme",
        "Avete mai provato a cambiare qualcosa insieme agli utenti?",
        YES_NO,
        { visibleWhen: withUsers },
      ),
      story(
        "cambiare-insieme-esempio",
        "Potresti farci un esempio di che cosa avete provato a cambiare?",
        400,
        isOneOf("cambiare-insieme", "si"),
      ),
    ],
  };
}

function motivesSection(): Step {
  return {
    id: stepId("motivazioni-e-cambiamenti"),
    title: "Motivazioni e cambiamenti",
    fields: [
      scale("soddisfazione", "Il tuo lavoro ti soddisfa?", [
        ["si", "Sì"],
        ["in-parte", "In parte"],
        ["no", "No"],
      ]),
      openQuestion(
        "perche-lavoro",
        "Perché fai questo lavoro? Che cosa ti dà, e che cosa ti toglie?",
        600,
      ),
      pick(
        "cosa-cambieresti",
        "Che cosa cambieresti del tuo lavoro?",
        [
          ["compenso", "Retribuzione"],
          ["stabilita", "Stabilità"],
          ["orari", "Orari"],
          ["carico", "Carico di lavoro"],
          ["riconoscimento", "Riconoscimento"],
          ["decidere", "Possibilità di decidere"],
          ["risorse", "Risorse"],
          ["formazione", "Formazione"],
          ["qualita", "Qualità del servizio"],
          ["rapporti", "Rapporti con colleghi e responsabili"],
          ["niente", "Niente"],
        ],
        { exclusive: ["niente"] },
      ),
    ],
  };
}

function educationQuestion(): Field {
  return choose("titolo-di-studio", "Qual è il tuo titolo di studio?", [
    ["media", "Licenza elementare o media"],
    ["qualifica", "Qualifica professionale"],
    ["diploma", "Diploma di scuola superiore"],
    ["triennale", "Laurea triennale"],
    ["magistrale", "Laurea magistrale o a ciclo unico"],
    ["post-laurea", "Master, specializzazione o dottorato"],
  ]);
}

function aboutYouSection(): Step {
  return {
    id: stepId("su-di-te"),
    title: "Su di te",
    description:
      "Tranne il titolo di studio, queste domande sono facoltative. Ci aiutano a capire chi ha risposto.",
    fields: [
      pick(
        "altre-attivita",
        "Svolgi anche altre attività nel sociale?",
        [
          ["pagate", "Lavoro retribuito"],
          ["volontariato", "Volontariato"],
          ["nessuna", "Nessuna"],
        ],
        { exclusive: ["nessuna"] },
      ),
      scale("anni-nel-sociale", "Da quanto tempo lavori nel sociale?", [
        ["meno-1", "Meno di un anno"],
        ["1-3", "Da 1 a 3 anni"],
        ["4-10", "Da 4 a 10 anni"],
        ["11-20", "Da 11 a 20 anni"],
        ["oltre-20", "Più di 20 anni"],
      ]),
      scale("quartiere", "In quale zona abiti?", [...zones, ["fuori-modena", "Fuori Modena"]]),
      pick("di-cosa-vivi", "Da dove proviene il tuo reddito?", [
        ["sociale", "Lavoro nel sociale"],
        ["altri-lavori", "Altri lavori"],
        ["pensione", "Pensione"],
        ["sussidi", "Borsa di studio o sussidi"],
        ["aiuto", "Aiuto della famiglia o di altre persone"],
        ["risparmi", "Risparmi"],
      ]),
      scale("eta", "Quanti anni hai?", [
        ["18-24", "18–24"],
        ["25-34", "25–34"],
        ["35-44", "35–44"],
        ["45-54", "45–54"],
        ["55-64", "55–64"],
        ["65-oltre", "65 o più"],
      ]),
      choose("genere", "In quale genere ti riconosci?", [
        ["donna", "Donna"],
        ["uomo", "Uomo"],
        ["non-binario", "Non binario"],
        NO_ANSWER,
      ]),
    ]
      .map(optional)
      .toSpliced(5, 0, educationQuestion()),
  };
}

function closingSection(): Step {
  return {
    id: stepId("per-concludere"),
    title: "Per concludere",
    fields: [
      story(
        "racconto-esperienza",
        "Vorresti raccontarci un’esperienza, o qualcosa che non ti abbiamo chiesto?",
        1500,
      ),
      openQuestion(
        "domanda-altri-enti",
        "Quale domanda vorresti fare a chi svolge il tuo lavoro in altri enti?",
        600,
      ),
      multiple(
        "interessi",
        "Ti va di restare in contatto?",
        [
          ["risultati", "Fatemi sapere com’è andata l’inchiesta"],
          ["colloquio", "Facciamo due chiacchiere"],
          ["incontro", "Vorrei conoscere altre persone che fanno questo lavoro"],
          ["niente", "Per ora no"],
        ],
        {
          description: `${MANY_ANSWERS} Se ci lasci un contatto sapremo che le risposte sono tue, ma restano tra noi.`,
          exclusive: ["niente"],
          ordered: true,
        },
      ),
      scale(
        "canale",
        "Come preferisci che ti contattiamo?",
        [
          ["email", "E-mail"],
          ["telefono", "Telefono"],
        ],
        { visibleWhen: includesAny("interessi", "risultati", "colloquio", "incontro") },
      ),
      {
        ...baseField("email", "email", "Il tuo indirizzo e-mail", {
          visibleWhen: isOneOf("canale", "email"),
        }),
        placeholder: "nome@esempio.it",
      },
      baseField("telefono", "phone", "Il tuo numero di telefono", {
        visibleWhen: isOneOf("canale", "telefono"),
      }),
    ],
  };
}

type AlternateText = { label?: string; description?: string };
type PastField = AlternateText & {
  options?: Record<string, string>;
  alternatives?: Record<string, string>;
};

const pastSteps: Record<string, AlternateText> = {
  "orari-e-retribuzione": { description: "Pensa a una settimana normale di quel periodo." },
  "risorse-e-problemi": {
    description: "Pensa alla tua équipe di allora, o alle persone con cui lavoravi ogni giorno.",
  },
};

const pastFields: Record<string, PastField> = {
  organizzazione: {
    label: "Per quale tipo di ente lavoravi?",
    options: { "per-conto-mio": "Nessuno, lavoravo in autonomia" },
  },
  socio: { label: "Facevi parte dei soci?" },
  appalto: {
    label: "Lavoravi in appalto?",
    description: "Per esempio, il servizio era di un ente pubblico ma lo gestiva un altro ente.",
  },
  "zona-attivita": { label: "In quale zona lavoravi?" },
  "cosa-fai": { label: "Di cosa ti occupavi?" },
  contratto: { label: "Con quale contratto lavoravi?" },
  livello: {
    label: "Che contratto avevi, e con quale inquadramento e livello?",
    description:
      "Per esempio: contratto delle cooperative sociali, educatrice, livello D2. Era indicato in busta paga.",
  },
  assicurazione: { label: "Avevi un’assicurazione?" },
  dipendenti: { label: "Quanti dipendenti aveva l’organizzazione?" },
  sindacato: { label: "Nel tuo posto di lavoro era presente un sindacato?" },
  "iscrizione-sindacato": { label: "Eri iscritto o iscritta a un sindacato?" },
  "ore-previste": {
    label: "Quante ore a settimana erano previste?",
    alternatives: { "nessun-orario": "Non avevo ore fissate" },
  },
  "ore-reali": { label: "Quante ore a settimana lavoravi davvero?" },
  "organizzazione-tempo": { label: "Come organizzavi il tuo tempo?" },
  "ore-in-piu": { label: "Quante delle ore in più venivano pagate o recuperate?" },
  "attivita-fuori-orario": { label: "Quali attività svolgevi fuori dall’orario?" },
  disconnessione: {
    label: "Se ti contattavano fuori dall’orario, potevi non rispondere?",
    options: { dipende: "Dipendeva", "non-contattano": "Non mi contattavano" },
  },
  compenso: { label: "Quanto guadagnavi al mese, all’incirca?" },
  assegno: { label: "Quanto ricevevi al mese, tra assegno e rimborsi?" },
  ritardi: { label: "Come arrivavano i pagamenti?" },
  mansioni: { label: "Quali erano le tue mansioni?" },
  "con-chi": { label: "Con chi lavoravi?" },
  quanti: {
    label: "Quante persone c’erano nella tua équipe, contando anche te?",
    options: { "nessuna-equipe": "Non avevo un’équipe" },
  },
  "senza-volontari": {
    label: "Secondo te, come sarebbe andata avanti l’attività senza volontari?",
    options: { "come-adesso": "Allo stesso modo", "si-fermerebbe": "Si sarebbe fermata" },
  },
  "fuori-incarico": {
    label: "Sentivi di svolgere mansioni che non ti competevano?",
    options: { "non-chiaro": "Non era chiaro quali mi competessero" },
  },
  rifiuto: { label: "Rifiutavi le mansioni che non ti competevano?" },
  "perche-accettato": {
    label: "Quando accettavi, per quale motivo lo facevi?",
    options: {
      interesse: "Mi interessava",
      straordinari: "Gli straordinari erano pagati",
      utenti: "Non volevo lasciare soli gli utenti",
      colleghi: "Non volevo far ricadere il lavoro sui colleghi",
      conseguenze: "Temevo le conseguenze di un rifiuto",
    },
  },
  decidi: { label: "Tu e la tua équipe, su cosa avevate potere decisionale?" },
  "come-sai-decisioni": {
    label: "Come venivi a conoscenza delle decisioni che riguardavano il tuo lavoro?",
    options: {
      "prima-insieme": "Ne discutevamo prima, insieme",
      "comunicate-prima": "Mi venivano comunicate in anticipo",
      "a-cose-fatte": "Mi venivano comunicate a cose fatte",
      "non-comunicate": "Non mi venivano comunicate",
    },
  },
  fondi: { label: "Se lo sai, potresti indicarci da dove arrivavano i finanziamenti?" },
  "risorse-bastano": {
    label: "Avevate le risorse necessarie per lavorare bene?",
    options: { dipende: "Dipendeva" },
  },
  mancato: { label: "Che cosa vi mancava?" },
  "come-sopperite": {
    label: "Come sopperivate alle mancanze?",
    options: { niente: "Non riuscivamo a sopperire" },
  },
  "dove-ne-parlate": { label: "Quando c’era un problema, dove ne parlavate?" },
  "perche-informale": { label: "Potresti dirci perché ne parlavate fuori dalle riunioni?" },
  "altre-realta": {
    label: "Ti confrontavi con chi faceva il tuo lavoro in altri enti?",
    options: {
      "mai-conosco": "Mai, ma conoscevo qualcuno",
      "mai-nessuno": "Non conoscevo nessuno",
    },
  },
  "contatto-utenti": { label: "Lavoravi a contatto con gli utenti?" },
  utenti: { label: "Potresti dirci con quali utenti lavoravi?" },
  "richieste-utenti": {
    label: "Gli utenti ti facevano richieste che andavano oltre il servizio previsto?",
  },
  "cosa-chiedono": { label: "Potresti descriverci che cosa ti chiedevano?" },
  "chi-decide": {
    label: "Chi decideva come rispondere a queste richieste?",
    options: { nessuno: "Nessuno, restavano in sospeso" },
  },
  soddisfazione: { label: "Il tuo lavoro ti soddisfaceva?" },
  "perche-lavoro": {
    label: "Perché facevi questo lavoro? Che cosa ti dava, e che cosa ti toglieva?",
  },
  "cosa-cambieresti": { label: "Che cosa avresti cambiato del tuo lavoro?" },
  "altre-attivita": { label: "Svolgevi anche altre attività nel sociale?" },
  "anni-nel-sociale": { label: "Per quanto tempo hai lavorato nel sociale?" },
  "di-cosa-vivi": { label: "Da dove proveniva il tuo reddito?" },
  "domanda-altri-enti": {
    label: "Quale domanda vorresti fare a chi svolge in altri enti il lavoro che facevi tu?",
  },
};

function createPastTexts(): Record<string, AlternateText> {
  const labelsById = (
    fieldKey: string,
    labels: Record<string, string> = {},
    toId: (fieldKey: string, key: string) => string,
  ) => Object.entries(labels).map(([key, label]) => [toId(fieldKey, key), { label }] as const);

  return Object.fromEntries([
    ...Object.entries(pastSteps).map(([key, texts]) => [stepId(key), texts] as const),
    ...Object.entries(pastFields).flatMap(([key, { options, alternatives, ...texts }]) => [
      [fieldId(key), texts] as const,
      ...labelsById(key, options, optionId),
      ...labelsById(key, alternatives, alternativeId),
    ]),
  ]);
}

export function buildLavoroSocialeDefinition() {
  return {
    version: 1,
    copy: {
      ...baseCopy,
      introduction: [
        "Nel sociale abbiamo incontrato attività tenute aperte mentre le risorse calano, lavoro precario, compiti che vanno oltre le mansioni riconosciute. Con questo questionario vogliamo ricostruire come è organizzato questo lavoro e che cosa lo tiene in piedi, dal punto di vista di chi lo svolge, e capire se chi lavora in realtà diverse incontra gli stessi problemi.",
        "Ti chiediamo come lavori: contratti, orari e retribuzioni, lavoro non riconosciuto, risorse, chi decide.",
        "Non ti chiediamo il nome. Pubblichiamo i risultati solo in forma aggregata; le risposte aperte ci aiutano a capire, ma non vengono pubblicate.",
      ].join("\n\n"),
      privacyNotice: "Non scrivere nomi né dettagli che facciano riconoscere qualcuno.",
      resumeMessage: "",
      alreadySubmittedMessage: "Hai già risposto a questo questionario. Grazie.",
      earlyEndTitle: "Grazie per l’interesse",
      earlyEndMessage:
        "Questo questionario è rivolto a chi lavora, o ha lavorato, nel sociale a Modena.",
      successTitle: "Grazie",
      successMessage:
        "Le tue risposte sono state inviate. Se ci hai lasciato un recapito, ti contatteremo. Pubblicheremo i risultati su Middleware.",
      completionCtaLabel: "Torna a Middleware",
      completionCtaHref: "/",
    },
    steps: [
      startSection(),
      activitySection(),
      hoursAndPaySection(),
      tasksSection(),
      resourcesSection(),
      peopleSection(),
      motivesSection(),
      aboutYouSection(),
      closingSection(),
    ],
    alternateWording: { when: inThePast, texts: createPastTexts() },
  };
}

export const LAVORO_SOCIALE_DESCRIPTION =
  "Lavori, o hai lavorato, nel sociale a Modena? In una cooperativa, in un servizio pubblico o in un’associazione, anche con volontariato, servizio civile o tirocinio: questo questionario è per te.";

export const lavoroSocialeQuestionnaire = {
  id: stableId("questionnaire:main"),
  title: "Questionario sul lavoro sociale a Modena",
  slug: LAVORO_SOCIALE_SLUG,
  titleStyled: [
    { text: "Questionario sul lavoro ", tone: "default" },
    { text: "sociale", tone: "primary" },
    { text: " a Modena", tone: "default" },
  ],
  descriptionRich: createDescriptionRich([LAVORO_SOCIALE_DESCRIPTION]),
  definition: buildLavoroSocialeDefinition(),
};

export function createLavoroSocialeSql() {
  return createQuestionnaireUpsertSql([lavoroSocialeQuestionnaire]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.stdout.write(createLavoroSocialeSql());
}
