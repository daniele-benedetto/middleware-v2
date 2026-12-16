import { pathToFileURL } from "node:url";

import {
  baseCopy,
  createDescriptionRich,
  createQuestionnaireBuilder,
  createQuestionnaireUpsertSql,
} from "./builder.ts";

import type { ChoiceSettings, Field, OptionEntry, Rule, Step } from "./builder.ts";

export const LAVORO_SOCIALE_V7_SLUG = "lavoro-sociale-modena-v7";

const {
  stableId,
  fieldId,
  optionId,
  alternativeId,
  stepId,
  isOneOf,
  includesAny,
  baseField,
  single,
  multiple,
  decimal,
  text,
} = createQuestionnaireBuilder("middleware:lavoro-sociale-modena-v7");

export { alternativeId, fieldId, optionId };

const NO_NAMES = "Senza nomi né dettagli che facciano riconoscere qualcuno.";
const MANY_ANSWERS = "Puoi scegliere più risposte.";
const NO_ANSWER: OptionEntry = ["preferisco-non-rispondere", "Preferisco non rispondere"];
const DONT_KNOW: OptionEntry = ["non-so", "Non lo so"];
const YES_NO: readonly OptionEntry[] = [
  ["si", "Sì"],
  ["no", "No"],
];

const currently = isOneOf("attivita", "adesso");
const inThePast = isOneOf("attivita", "passato");

const EMPLOYED = ["indeterminato", "termine", "dipendente-nonso"];
const PAID = [
  "indeterminato",
  "termine",
  "dipendente-nonso",
  "collaborazione",
  "piva",
  "nero",
  "altro-pagato",
];
const ALLOWANCE = ["civile", "tirocinio"];
const UNPAID = ["volontariato", "altro-non-pagato"];

const zones: readonly OptionEntry[] = [
  ["sacca", "Sacca"],
  ["crocetta", "Crocetta"],
  ["santanna", "Sant’Anna, Torrazzi e Modena Nord"],
  ["san-lazzaro", "San Lazzaro e Modena Est"],
  ["centro", "Centro storico e San Cataldo"],
  ["buon-pastore", "Buon Pastore e Sant’Agnese"],
  ["san-damaso", "San Damaso e San Donnino"],
  ["san-faustino", "San Faustino, Villaggio Giardino e Saliceta San Giuliano"],
  ["madonnina", "Madonnina e Modena Ovest"],
  ["baggiovara", "Baggiovara, Cognento e Cittanova"],
  ["albareto", "Albareto e frazioni a nord"],
];

const decisionAreas: readonly OptionEntry[] = [
  ["orari", "Orari e turni"],
  ["chi-fa-cosa", "Chi fa cosa"],
  ["organizzazione", "Come si organizzano le attività"],
  ["obiettivi", "Obiettivi"],
  ["richieste", "Come rispondere agli utenti"],
  ["soldi", "Uso dei soldi"],
  ["continuita", "Se un’attività continua o si ferma"],
  ["niente", "Niente di tutto questo"],
];

const frequency: readonly OptionEntry[] = [
  ["spesso", "Spesso"],
  ["ogni-tanto", "Ogni tanto"],
  ["mai", "Mai"],
];

function openQuestion(key: string, label: string, maxLength: number, visibleWhen?: Rule) {
  return text(key, label, maxLength, { visibleWhen });
}

function story(key: string, label: string, maxLength: number, visibleWhen?: Rule) {
  return text(key, label, maxLength, { description: NO_NAMES, visibleWhen });
}

function shortAnswer(key: string, label: string, visibleWhen: Rule) {
  return text(key, label, 200, { visibleWhen });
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
  return single(key, label, entries, {
    other: "Altro",
    ordered: true,
    ...settings,
  });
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
      single(
        "attivita",
        "Lavori nel sociale a Modena?",
        [
          ["adesso", "Sì"],
          ["passato", "Ci ho lavorato, ora non più"],
          ["mai", "No"],
        ],
        {
          description: "Vale anche se fai volontariato, servizio civile o tirocinio.",
          ordered: true,
        },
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
    ],
  };
}

function activitySection(): Step {
  return {
    id: stepId("la-tua-attivita"),
    title: "Il tuo lavoro",
    description: "Se ne hai più di uno, pensa a quello principale.",
    fields: [
      pick("cosa-fai", "Di cosa ti occupi, o ti occupavi?", [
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
      single(
        "contratto",
        "Con che contratto?",
        [
          ["indeterminato", "Dipendente a tempo indeterminato"],
          ["termine", "Dipendente a termine"],
          ["dipendente-nonso", "Dipendente, ma non so con che contratto"],
          ["collaborazione", "Collaborazione o prestazione occasionale"],
          ["piva", "Partita IVA"],
          ["nero", "In nero"],
          ["volontariato", "Volontariato"],
          ["civile", "Servizio civile"],
          ["tirocinio", "Tirocinio o stage"],
          ["altro-pagato", "Altro, pagato"],
          ["altro-non-pagato", "Altro, non pagato"],
          NO_ANSWER,
        ],
        { ordered: true },
      ),
      scale("bando", "Il progetto si regge, o si reggeva, su un bando?", [
        ["scadenza", "Sì, finisce con il bando"],
        ["stabile", "No, è stabile"],
        DONT_KNOW,
      ]),
      scale("assicurazione", "Sei assicurato o assicurata?", [...YES_NO, DONT_KNOW], {
        visibleWhen: isOneOf("contratto", "volontariato"),
      }),
      scale("sindacato", "Dove lavori, o lavoravi, c’è un sindacato?", [...YES_NO, DONT_KNOW]),
      shortAnswer("sindacato-quale", "Quale?", isOneOf("sindacato", "si")),
    ],
  };
}

function placeSection(): Step {
  return {
    id: stepId("dove"),
    title: "Dove",
    fields: [
      single(
        "organizzazione",
        "Per chi lavori, o lavoravi?",
        [
          ["cooperativa", "Cooperativa sociale"],
          ["associazione", "Associazione"],
          ["fondazione", "Fondazione"],
          ["pubblico", "Ente pubblico"],
          ["religiosa", "Parrocchia o realtà religiosa"],
          ["impresa", "Impresa privata"],
          ["informale", "Gruppo informale"],
          ["per-conto-mio", "Per conto mio"],
        ],
        {
          other: "Altro",
          ordered: true,
        },
      ),
      scale("socio", "Sei, o eri, socio o socia?", [...YES_NO, DONT_KNOW], {
        visibleWhen: isOneOf("organizzazione", "cooperativa", "associazione"),
      }),
      multiple(
        "zona-attivita",
        "In che zona?",
        [...zones, ["tutta-la-citta", "In tutta la città"]],
        {
          description: "Se sei a cavallo tra due zone, sceglile tutte e due.",
          exclusive: ["tutta-la-citta"],
          ordered: true,
        },
      ),
    ],
  };
}

function stoppedSection(): Step {
  return {
    id: stepId("perche-hai-smesso"),
    title: "Perché hai smesso",
    visibleWhen: inThePast,
    fields: [
      pick("perche-smesso", "Perché hai smesso?", [
        ["fine-contratto", "È finito il progetto o il contratto"],
        ["compenso", "Pagavano poco"],
        ["orari", "Orari"],
        ["carico", "Troppo lavoro"],
        ["disaccordi", "Contrasti con responsabili o colleghi"],
        ["altro-lavoro", "Ho trovato altro"],
        ["cura", "Dovevo occuparmi di qualcuno"],
        ["studi", "Ho finito di studiare"],
        ["scelta", "Scelta personale"],
      ]),
    ],
  };
}

function timeAndMoneySection(): Step {
  return {
    id: stepId("tempo-e-soldi"),
    title: "Tempo e soldi",
    description: "Pensa a una settimana normale.",
    visibleWhen: currently,
    fields: [
      decimal("ore-previste", "Quante ore a settimana dovresti fare?", [
        ["nessun-orario", "Non ho ore fissate"],
      ]),
      decimal("ore-reali", "E quante ne fai davvero?", [], {
        description: "Conta anche riunioni, messaggi, preparazione e spostamenti.",
      }),
      choose(
        "organizzazione-tempo",
        "Come ti organizzi?",
        [
          ["turni", "Giorni fissi o turni"],
          ["regolare", "Con regolarità, ma senza orari fissi"],
          ["disponibilita", "Do la mia disponibilità di volta in volta"],
        ],
        { visibleWhen: isOneOf("contratto", ...UNPAID, ...ALLOWANCE) },
      ),
      scale(
        "ore-in-piu",
        "Le ore in più te le pagano o le recuperi?",
        [
          ["tutte", "Sì, tutte"],
          ["in-parte", "Solo in parte"],
          ["no", "No"],
          ["nessuna", "Non faccio ore in più"],
        ],
        { visibleWhen: isOneOf("contratto", ...EMPLOYED, "nero", "altro-pagato", ...ALLOWANCE) },
      ),
      scale(
        "compenso",
        "Quanto prendi al mese, più o meno?",
        [
          ["meno-500", "Meno di 500 €"],
          ["500-999", "500–999 €"],
          ["1000-1499", "1.000–1.499 €"],
          ["1500-1999", "1.500–1.999 €"],
          ["2000-oltre", "2.000 € o più"],
          NO_ANSWER,
        ],
        {
          description: "Netto, quello che ti arriva davvero.",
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
        "Ti pagano in ritardo?",
        [
          ["no", "No"],
          ["ritardo", "Sì, ma alla fine pagano"],
          ["debito", "Sì, e mi devono ancora dei soldi"],
          NO_ANSWER,
        ],
        { visibleWhen: isOneOf("contratto", ...PAID, ...ALLOWANCE) },
      ),
    ],
  };
}

function tasksSection(): Step {
  return {
    id: stepId("compiti-e-decisioni"),
    title: "Compiti e decisioni",
    visibleWhen: currently,
    fields: [
      pick("mansioni", "Su cosa passi le tue ore?", [
        ["utenti", "Stare con gli utenti"],
        ["preparare", "Preparare le attività"],
        ["riunioni", "Fare riunioni"],
        ["documenti", "Scrivere relazioni e documenti"],
        ["turni", "Organizzare turni e persone"],
        ["fondi", "Cercare fondi e scrivere bandi"],
        ["comunicazione", "Fare comunicazione"],
        ["accompagnamenti", "Accompagnare le persone"],
        ["pulizie", "Pulire e sistemare"],
      ]),
      pick(
        "con-chi",
        "Con chi lavori?",
        [
          ["pagati", "Persone pagate"],
          ["volontari", "Volontari"],
          ["civile", "Servizio civile"],
          ["tirocinanti", "Tirocinanti"],
          ["da-solo", "Da solo o da sola"],
        ],
        { exclusive: ["da-solo"] },
      ),
      scale(
        "quanti",
        "Quanti siete, contando anche te?",
        [
          ["2-5", "Da 2 a 5"],
          ["6-15", "Da 6 a 15"],
          ["oltre-15", "Più di 15"],
        ],
        { visibleWhen: includesAny("con-chi", "pagati", "volontari", "civile", "tirocinanti") },
      ),
      scale(
        "senza-volontari",
        "Secondo te, senza volontari l’attività andrebbe avanti?",
        [
          ["come-adesso", "Sì, come adesso"],
          ["di-meno", "Sì, ma si farebbe meno"],
          ["si-fermerebbe", "No, si fermerebbe"],
        ],
        { required: false, visibleWhen: includesAny("con-chi", "volontari") },
      ),
      scale("fuori-incarico", "Ti capita di fare cose che non toccano a te?", [
        ...frequency,
        ["nessun-incarico", "Non è chiaro cosa tocca a me"],
      ]),
      openQuestion(
        "quali-cose",
        "Che cosa, per esempio?",
        400,
        isOneOf("fuori-incarico", "spesso", "ogni-tanto"),
      ),
      choose("formazione", "Ti hanno formato per quello che fai?", [
        ["pagata", "Sì, pagata e in orario di lavoro"],
        ["a-mie-spese", "Sì, ma nel mio tempo o a mie spese"],
        ["imparato-facendo", "No, ho imparato facendo"],
        ["non-serviva", "Non mi è servita"],
      ]),
      pick("decidi", "Su cosa decidi davvero?", decisionAreas, {
        description:
          "Conta anche se decidi insieme ad altri, non se dai solo un parere. Puoi scegliere più risposte.",
        exclusive: ["niente"],
      }),
      choose("come-sai-decisioni", "Come scopri le decisioni che ti riguardano?", [
        ["prima-insieme", "Le discutiamo prima, insieme"],
        ["spiegate-dopo", "Ce le spiegano dopo"],
        ["a-cose-fatte", "Le scopro a cose fatte"],
        ["dipende", "Dipende"],
      ]),
    ],
  };
}

function askedMoreSection(): Step {
  const askedMore = isOneOf("chiesto-di-piu", "spesso", "ogni-tanto", "nessun-accordo");
  return {
    id: stepId("quando-ti-chiedono-di-piu"),
    title: "Quando ti chiedono di più",
    visibleWhen: currently,
    fields: [
      scale("chiesto-di-piu", "Ti chiedono più di quello concordato?", [
        ...frequency,
        ["nessun-accordo", "Non ci sono accordi chiari"],
      ]),
      scale("carico-normale", "Ti sembra normale quanto lavori?", [
        ["normale", "Sì, il lavoro è questo"],
        ["funziona-cosi", "No, ma qui funziona così"],
        ["da-cambiare", "No, e andrebbe cambiato"],
        ["non-saprei", "Non saprei"],
      ]),
      scale(
        "detto-no",
        "Hai mai detto di no?",
        [
          ["si", "Sì"],
          ["a-volte", "A volte sì, a volte no"],
          ["sempre-accettato", "No, ho sempre accettato"],
        ],
        { visibleWhen: askedMore },
      ),
      pick(
        "dopo-il-no",
        "L’ultima volta che hai detto no, cos’è successo?",
        [
          ["niente", "Niente di particolare"],
          ["altri", "Lo ha fatto qualcun altro"],
          ["rinviata", "L’attività è stata rinviata o ridotta"],
          ["tensioni", "Ci sono state tensioni"],
          ["soldi", "Ci ho rimesso dei soldi"],
        ],
        { exclusive: ["niente"], visibleWhen: isOneOf("detto-no", "si", "a-volte") },
      ),
      pick(
        "perche-accettato",
        "Quando dici di sì, perché lo fai?",
        [
          ["interesse", "Mi interessa"],
          ["guadagno", "Per i soldi"],
          ["utenti", "Per non lasciare soli gli utenti"],
          ["colleghi", "Per non scaricare i colleghi"],
          ["paura", "Per paura delle conseguenze"],
          ["nessuna-scelta", "Non ho scelta"],
        ],
        { visibleWhen: isOneOf("detto-no", "a-volte", "sempre-accettato") },
      ),
      story("racconto-di-piu", "Ci racconti l’ultima volta che è successo?", 600, askedMore),
    ],
  };
}

function resourcesSection(): Step {
  const lacking = isOneOf("risorse-bastano", "no");
  return {
    id: stepId("risorse-e-problemi"),
    title: "Risorse e problemi",
    visibleWhen: currently,
    fields: [
      pick(
        "fondi",
        "Se lo sai, da dove arrivano i soldi?",
        [
          ["comune", "Comune"],
          ["regione", "Regione"],
          ["stato", "Stato"],
          ["europa", "Unione europea"],
          ["fondazioni", "Fondazioni"],
          ["donazioni", "Donazioni"],
          DONT_KNOW,
        ],
        { exclusive: [DONT_KNOW[0]], required: false },
      ),
      scale("risorse-bastano", "Avete quello che serve per lavorare bene?", [
        ["si", "Sì"],
        ["no", "No"],
        ["dipende", "Dipende"],
        DONT_KNOW,
      ]),
      pick(
        "mancato",
        "Cosa vi manca?",
        [
          ["pagati", "Persone pagate"],
          ["volontari", "Volontari"],
          ["tempo", "Tempo"],
          ["soldi", "Soldi"],
          ["spazi", "Spazi"],
          ["materiali", "Materiali"],
          ["formazione", "Formazione"],
          ["burocrazia", "Aiuto con la burocrazia"],
        ],
        { visibleWhen: lacking },
      ),
      pick(
        "come-tirato-avanti",
        "Come avete tirato avanti?",
        [
          ["ore-gratis", "Ore in più non pagate"],
          ["tasca-nostra", "Soldi di tasca nostra"],
          ["diviso-lavoro", "Ci siamo riorganizzati"],
          ["fatto-meno", "Abbiamo fatto meno o rinviato"],
          ["ottenuto", "Abbiamo chiesto e ottenuto di più"],
        ],
        { visibleWhen: lacking },
      ),
      pick(
        "dove-ne-parlate",
        "Quando qualcosa non va, dove ne parlate?",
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
        "Perché ne parlate tra voi?",
        400,
        includesAny("dove-ne-parlate", "informale"),
      ),
      story(
        "racconto-problema",
        "Ci racconti un problema che avete affrontato insieme?",
        600,
        includesAny(
          "dove-ne-parlate",
          "equipe",
          "sindacato",
          "responsabile",
          "personale",
          "informale",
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
    visibleWhen: currently,
    fields: [
      scale("altre-realta", "Parli mai con chi fa il tuo lavoro in altre realtà?", [
        ["spesso", "Spesso"],
        ["ogni-tanto", "Ogni tanto"],
        ["no-conosco", "No, anche se conosco qualcuno"],
        ["no-nessuno", "No, non conosco nessuno"],
      ]),
      scale("contatto-utenti", "Lavori a contatto con gli utenti?", YES_NO),
      openQuestion("utenti", "Con che utenti lavori?", 400, withUsers),
      scale("richieste-utenti", "Gli utenti ti chiedono più del previsto?", frequency, {
        visibleWhen: withUsers,
      }),
      story("cosa-chiedono", "Cosa ti chiedono?", 400, askedBeyond),
      pick(
        "chi-decide",
        "Chi decide cosa fare con queste richieste?",
        [
          ["io", "Io"],
          ["gruppo", "Il gruppo di lavoro"],
          ["responsabile", "Un responsabile o la direzione"],
          ["ente-pubblico", "Un ente pubblico"],
          ["regole", "Le regole del progetto"],
          ["insieme", "Noi, insieme agli utenti"],
          ["nessuno", "Nessuno, resta tutto in sospeso"],
          DONT_KNOW,
        ],
        { exclusive: ["nessuno", DONT_KNOW[0]], visibleWhen: askedBeyond },
      ),
      shortAnswer("ente-quale", "Quale ente?", includesAny("chi-decide", "ente-pubblico")),
      scale(
        "cambiare-insieme",
        "Avete mai provato a cambiare qualcosa insieme agli utenti?",
        YES_NO,
        { visibleWhen: withUsers },
      ),
    ],
  };
}

function motivesSection(): Step {
  return {
    id: stepId("perche-lo-fai"),
    title: "Perché lo fai, cosa cambieresti",
    visibleWhen: currently,
    fields: [
      scale("soddisfazione", "Sei contento o contenta del tuo lavoro?", [
        ["si", "Sì"],
        ["in-parte", "In parte"],
        ["no", "No"],
      ]),
      openQuestion(
        "perche-soddisfazione",
        "Perché?",
        400,
        isOneOf("soddisfazione", "si", "in-parte", "no"),
      ),
      pick(
        "perche-continui",
        "Perché continui a farlo?",
        [
          ["reddito", "Mi servono i soldi"],
          ["futuro", "Mi serve per il futuro"],
          ["esperienza", "Imparo"],
          ["valori", "Ci credo"],
          ["piace", "Mi piace"],
          ["quartiere", "Ci tengo al quartiere"],
          ["persone", "Le persone con cui lavoro"],
          ["responsabilita", "Sento una responsabilità"],
          ["nessuna-alternativa", "Non ho alternative"],
        ],
        { description: "Scegline fino a tre.", maxSelections: 3 },
      ),
      pick(
        "cosa-cambieresti",
        "Cosa cambieresti prima di tutto?",
        [
          ["compenso", "Compenso"],
          ["stabilita", "Stabilità"],
          ["orari", "Orari"],
          ["carico", "Carico di lavoro"],
          ["riconoscimento", "Riconoscimento"],
          ["decidere", "Possibilità di decidere"],
          ["risorse", "Risorse"],
          ["qualita", "Qualità del servizio"],
          ["rapporti", "Rapporti con gli altri"],
          ["niente", "Niente"],
        ],
        { description: "Scegline fino a due.", exclusive: ["niente"], maxSelections: 2 },
      ),
    ],
  };
}

function aboutYouSection(): Step {
  return {
    id: stepId("su-di-te"),
    title: "Su di te",
    description: "Servono a capire chi ha risposto. Puoi saltarle.",
    fields: [
      pick(
        "altre-attivita",
        "Fai anche altri lavori nel sociale?",
        [
          ["pagate", "Sì, pagati"],
          ["volontariato", "Sì, in volontariato"],
          ["no", "No"],
        ],
        { exclusive: ["no"], visibleWhen: currently },
      ),
      scale("attivita-passate", "Prima di questo, hai lavorato altrove nel sociale?", YES_NO),
      scale("quartiere", "In che zona abiti?", [
        ...zones,
        ["fuori-modena", "Fuori Modena"],
        NO_ANSWER,
      ]),
      pick(
        "di-cosa-vivi",
        "Di cosa vivi?",
        [
          ["sociale", "Il lavoro nel sociale"],
          ["altri-lavori", "Altri lavori"],
          ["pensione", "Pensione"],
          ["sussidi", "Borsa di studio o sussidi"],
          ["aiuto", "Mi aiuta la famiglia o qualcun altro"],
          ["risparmi", "Risparmi"],
          NO_ANSWER,
        ],
        { exclusive: [NO_ANSWER[0]] },
      ),
      scale("eta", "Quanti anni hai?", [
        ["18-24", "18–24"],
        ["25-34", "25–34"],
        ["35-44", "35–44"],
        ["45-54", "45–54"],
        ["55-64", "55–64"],
        ["65-oltre", "65 o più"],
        NO_ANSWER,
      ]),
      choose("genere", "In che genere ti riconosci?", [
        ["donna", "Donna"],
        ["uomo", "Uomo"],
        ["non-binario", "Non binario"],
        NO_ANSWER,
      ]),
    ].map(optional),
  };
}

function questionsSection(): Step {
  return {
    id: stepId("le-tue-domande"),
    title: "Con parole tue",
    fields: [
      story("racconto-esperienza", "Vuoi raccontarci la tua esperienza?", 1000),
      openQuestion(
        "domanda-altre-realta",
        "Che domanda faresti a chi fa il tuo lavoro altrove?",
        600,
      ),
      story(
        "cosa-non-abbiamo-chiesto",
        "C’è qualcosa che non ti abbiamo chiesto e vuoi dirci?",
        1500,
      ),
    ],
  };
}

function contactSection(): Step {
  return {
    id: stepId("restiamo-in-contatto"),
    title: "Restiamo in contatto",
    fields: [
      baseField(
        "uso-recapito",
        "information",
        "Se ci lasci un’e-mail o un numero, li usiamo solo per questa inchiesta: per mandarti i risultati o invitarti a parlarne. Sapremo che queste risposte sono tue, ma restano tra noi. Per far cancellare il recapito scrivi a middlewaremodena@gmail.com.",
        { required: false },
      ),
      multiple(
        "interessi",
        "Vuoi restare in contatto?",
        [
          ["risultati", "Sì, mandatemi i risultati"],
          ["chiacchierata", "Sì, per fare due chiacchiere"],
          ["incontro", "Sì, per conoscere chi lavora in altre realtà"],
          ["niente", "No, grazie"],
        ],
        { description: MANY_ANSWERS, exclusive: ["niente"], ordered: true },
      ),
      single(
        "canale",
        "Come ti contattiamo?",
        [
          ["email", "E-mail"],
          ["telefono", "Telefono"],
        ],
        { ordered: true, visibleWhen: includesAny("interessi", "chiacchierata", "incontro") },
      ),
      {
        ...baseField("email", "email", "La tua e-mail", {
          visibleWhen: {
            match: "any",
            conditions: [includesAny("interessi", "risultati"), isOneOf("canale", "email")],
          },
        }),
        placeholder: "nome@esempio.it",
      },
      baseField("telefono", "phone", "Il tuo numero di telefono", {
        visibleWhen: isOneOf("canale", "telefono"),
      }),
    ],
  };
}

export function buildLavoroSocialeV7Definition() {
  return {
    version: 1,
    copy: {
      ...baseCopy,
      introduction: [
        "Stiamo facendo un’inchiesta su come si lavora nel sociale a Modena: orari, paghe, carichi, chi decide.",
        "Se ci lavori o ci hai lavorato, anche in volontariato, servizio civile o tirocinio, ci servono le tue risposte.",
        "Non ti chiediamo il nome. Mettiamo insieme le risposte di tutti e pubblichiamo solo i numeri: per esempio, quante persone fanno ore che nessuno paga. Quello che scrivi con parole tue resta tra noi.",
        "I risultati li pubblichiamo su Middleware e ne parliamo con chi vuole.",
      ].join("\n\n"),
      privacyNotice: "Non scrivere nomi né dettagli che facciano riconoscere qualcuno.",
      resumeMessage: "Avevi già cominciato: riprendi da dove avevi lasciato.",
      alreadySubmittedMessage: "Hai già risposto a questo questionario. Grazie.",
      successTitle: "Grazie",
      successMessage:
        "Ci hai dato una mano vera. Se ci hai lasciato un recapito, ci facciamo sentire noi. I risultati usciranno su Middleware.",
      completionCtaLabel: "Torna a Middleware",
      completionCtaHref: "/",
    },
    steps: [
      startSection(),
      activitySection(),
      placeSection(),
      stoppedSection(),
      timeAndMoneySection(),
      tasksSection(),
      askedMoreSection(),
      resourcesSection(),
      peopleSection(),
      motivesSection(),
      aboutYouSection(),
      questionsSection(),
      contactSection(),
    ],
  };
}

export const LAVORO_SOCIALE_V7_DESCRIPTION =
  "Lavori o hai lavorato nel sociale a Modena, in una cooperativa, in un servizio pubblico o in un’associazione? Questo questionario è per te. Il lavoro sociale tiene in piedi servizi e relazioni dentro la città, spesso tra bandi a termine, ore non pagate e decisioni prese altrove: con le tue risposte, anonime, proviamo a ricostruirne le condizioni a partire da chi lo fa ogni giorno.";

export const lavoroSocialeV7Questionnaire = {
  id: stableId("questionnaire:main"),
  title: "Il lavoro sociale a Modena",
  slug: LAVORO_SOCIALE_V7_SLUG,
  titleStyled: [
    { text: "Il lavoro ", tone: "default" },
    { text: "sociale", tone: "primary" },
    { text: " a Modena", tone: "default" },
  ],
  descriptionRich: createDescriptionRich([LAVORO_SOCIALE_V7_DESCRIPTION]),
  definition: buildLavoroSocialeV7Definition(),
};

export function createLavoroSocialeV7Sql() {
  return createQuestionnaireUpsertSql([lavoroSocialeV7Questionnaire]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.stdout.write(createLavoroSocialeV7Sql());
}
