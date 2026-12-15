import { pathToFileURL } from "node:url";

import { baseCopy, createQuestionnaireBuilder, createQuestionnaireUpsertSql } from "./builder.ts";

import type { OptionEntry, Rule, Step } from "./builder.ts";

export const LAVORO_SOCIALE_V5_SLUG = "lavoro-sociale-modena-v5";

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
} = createQuestionnaireBuilder("middleware:lavoro-sociale-modena-v5");

export { alternativeId, fieldId, optionId };

const NO_NAMES = "Niente nomi o dettagli che rendano riconoscibile qualcuno.";
const MANY_ANSWERS = "Puoi scegliere più risposte.";
const NO_ANSWER: OptionEntry = ["preferisco-non-rispondere", "Preferisco non rispondere"];

const currently = isOneOf("attivita", "adesso");
const stopped = isOneOf("attivita", "smesso-recente", "smesso-da-tempo");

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
  ["richieste", "Come rispondere a quello che chiedono le persone che seguite"],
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
  return text(key, label, maxLength, { description: NO_NAMES, visibleWhen });
}

function startSection(): Step {
  return {
    id: stepId("per-cominciare"),
    title: "Per cominciare",
    endWhen: {
      match: "any",
      conditions: [isOneOf("maggiorenne", "no"), isOneOf("attivita", "mai")],
    },
    fields: [
      single(
        "maggiorenne",
        "Hai almeno 18 anni?",
        [
          ["si", "Sì"],
          ["no", "No"],
        ],
        { ordered: true },
      ),
      single(
        "attivita",
        "Fai o hai fatto attività nel sociale a Modena?",
        [
          ["adesso", "Sì, adesso"],
          ["smesso-recente", "Ho smesso negli ultimi tre anni"],
          ["smesso-da-tempo", "Ho smesso da più di tre anni"],
          ["mai", "No, mai"],
        ],
        { ordered: true, visibleWhen: isOneOf("maggiorenne", "si") },
      ),
    ],
  };
}

function activitySection(): Step {
  return {
    id: stepId("la-tua-attivita"),
    title: "La tua attività",
    fields: [
      baseField(
        "ultima-attivita",
        "information",
        "Rispondi pensando all’ultima attività che hai fatto a Modena.",
        {
          required: false,
          visibleWhen: stopped,
        },
      ),
      multiple(
        "cosa-fai",
        "Di cosa ti occupi, o ti occupavi?",
        [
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
        ],
        { description: MANY_ANSWERS, other: "Altro", ordered: true },
      ),
      single(
        "contratto",
        "Con che contratto o accordo?",
        [
          ["indeterminato", "Dipendente a tempo indeterminato"],
          ["termine", "Dipendente a termine"],
          ["dipendente-nonso", "Dipendente, ma non so con che contratto"],
          ["collaborazione", "Collaborazione o prestazione occasionale"],
          ["piva", "Partita IVA"],
          ["nero", "Lavoro pagato senza contratto"],
          ["volontariato", "Volontariato"],
          ["civile", "Servizio civile"],
          ["tirocinio", "Tirocinio o stage"],
          ["altro-pagato", "Altro, con un compenso"],
          ["altro-non-pagato", "Altro, senza compenso"],
          NO_ANSWER,
        ],
        { ordered: true },
      ),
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
        "Per che tipo di organizzazione?",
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
          description: "Conta chi ti assume, ti dà l’incarico o organizza il volontariato.",
          other: "Altro",
          ordered: true,
        },
      ),
      multiple(
        "zona-attivita",
        "In che zona di Modena?",
        [...zones, ["tutta-la-citta", "In tutta la città"]],
        {
          description:
            "Conta dove fai l’attività, non dove ha sede l’organizzazione. Scegli la zona come la chiami tu: se sei a cavallo tra due zone, sceglile tutte e due.",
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
    visibleWhen: stopped,
    fields: [
      multiple(
        "perche-smesso",
        "Perché hai smesso?",
        [
          ["fine-contratto", "È finito il progetto o il contratto"],
          ["compenso", "Compenso"],
          ["orari", "Orari"],
          ["carico", "Carico di lavoro"],
          ["disaccordi", "Disaccordi"],
          ["altro-lavoro", "Ho trovato altro"],
          ["cura", "Dovevo occuparmi di qualcuno"],
          ["studi", "È finito il percorso di studi"],
          ["scelta", "Scelta personale"],
        ],
        { description: MANY_ANSWERS, other: "Altro", ordered: true, required: false },
      ),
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
      decimal(
        "ore-previste",
        "Quante ore a settimana dovresti fare?",
        [["nessun-orario", "Non ci sono ore fissate"]],
        {
          required: false,
        },
      ),
      decimal("ore-reali", "E quante ne fai davvero?", [], {
        description: "Conta anche riunioni, messaggi, preparazione e spostamenti.",
        required: false,
      }),
      single(
        "organizzazione-tempo",
        "Come ti organizzi?",
        [
          ["turni", "Giorni fissi o turni"],
          ["regolare", "Con regolarità, ma senza orari fissi"],
          ["disponibilita", "Do la mia disponibilità di volta in volta"],
        ],
        {
          ordered: true,
          required: false,
          visibleWhen: isOneOf("contratto", ...UNPAID, ...ALLOWANCE),
        },
      ),
      single(
        "ore-in-piu",
        "Le ore in più ti vengono pagate o recuperate?",
        [
          ["tutte", "Sì, tutte"],
          ["in-parte", "Solo in parte"],
          ["no", "No"],
          ["nessuna", "Non faccio ore in più"],
        ],
        {
          ordered: true,
          required: false,
          visibleWhen: isOneOf("contratto", ...PAID, ...ALLOWANCE),
        },
      ),
      single(
        "compenso",
        "Quanto prendi al mese per questa attività, in media?",
        [
          ["meno-500", "Meno di 500 €"],
          ["500-999", "500–999 €"],
          ["1000-1499", "1.000–1.499 €"],
          ["1500-1999", "1.500–1.999 €"],
          ["2000-oltre", "2.000 € o più"],
          NO_ANSWER,
        ],
        {
          description:
            "Quello che ti arriva, al netto delle tasse. Se hai la partita IVA, quello che fatturi.",
          ordered: true,
          required: false,
          visibleWhen: isOneOf("contratto", ...PAID),
        },
      ),
      single(
        "assegno",
        "Quanto ricevi al mese, tra assegno e rimborsi?",
        [
          ["niente", "Niente"],
          ["meno-500", "Meno di 500 €"],
          ["500-999", "500–999 €"],
          ["1000-oltre", "1.000 € o più"],
          NO_ANSWER,
        ],
        { ordered: true, required: false, visibleWhen: isOneOf("contratto", ...ALLOWANCE) },
      ),
      single(
        "ritardi",
        "Nell’ultimo anno ti hanno pagato in ritardo, o ti devono ancora dei soldi?",
        [
          ["no", "No"],
          ["ritardo", "Sì, in ritardo, ma poi mi hanno pagato"],
          ["debito", "Sì, mi devono ancora dei soldi"],
          NO_ANSWER,
        ],
        {
          ordered: true,
          required: false,
          visibleWhen: isOneOf("contratto", ...PAID, ...ALLOWANCE),
        },
      ),
    ],
  };
}

function askedMoreSection(): Step {
  const askedMore = isOneOf("chiesto-di-piu", "spesso", "ogni-tanto");
  return {
    id: stepId("quando-ti-chiedono-di-piu"),
    title: "Quando ti chiedono di più",
    visibleWhen: currently,
    fields: [
      single(
        "chiesto-di-piu",
        "Nell’ultimo anno ti hanno chiesto di fare più di quanto concordato?",
        [...frequency, ["nessun-accordo", "Non ci sono accordi chiari"]],
        { ordered: true, required: false },
      ),
      single(
        "carico-normale",
        "Secondo te, il carico che hai è normale per questo lavoro?",
        [
          ["normale", "Sì, il lavoro è questo"],
          ["funziona-cosi", "No, ma qui funziona così"],
          ["da-cambiare", "No, e andrebbe cambiato"],
          ["non-saprei", "Non saprei"],
        ],
        { ordered: true, required: false },
      ),
      single(
        "detto-no",
        "Ti è capitato di dire di no?",
        [
          ["si", "Sì"],
          ["a-volte", "A volte sì, a volte no"],
          ["sempre-accettato", "No, ho sempre accettato"],
        ],
        { ordered: true, required: false, visibleWhen: askedMore },
      ),
      multiple(
        "dopo-il-no",
        "Cosa è successo l’ultima volta che hai detto di no?",
        [
          ["niente", "Niente di particolare"],
          ["altri", "Lo ha fatto qualcun altro"],
          ["rinviata", "L’attività è stata rinviata o ridotta"],
          ["tensioni", "Ci sono state tensioni"],
          ["soldi", "Ci ho rimesso dei soldi"],
        ],
        {
          description: MANY_ANSWERS,
          exclusive: ["niente"],
          other: "Altro",
          ordered: true,
          required: false,
          visibleWhen: isOneOf("detto-no", "si", "a-volte"),
        },
      ),
      multiple(
        "perche-accettato",
        "Le volte che hai accettato, perché l’hai fatto?",
        [
          ["interesse", "Mi interessava"],
          ["guadagno", "Per guadagnare"],
          ["persone-seguite", "Per non lasciare scoperte le persone che seguiamo"],
          ["colleghi", "Per i colleghi"],
          ["paura", "Per paura delle conseguenze"],
          ["nessuna-scelta", "Non mi sembrava di avere scelta"],
        ],
        {
          description: MANY_ANSWERS,
          other: "Altro",
          ordered: true,
          required: false,
          visibleWhen: isOneOf("detto-no", "a-volte", "sempre-accettato"),
        },
      ),
      openQuestion(
        "racconto-di-piu",
        "Raccontaci l’ultima volta che ti hanno chiesto di più. Com’è andata?",
        600,
        askedMore,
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
      multiple(
        "con-chi",
        "Con chi fai questa attività?",
        [
          ["pagati", "Persone pagate"],
          ["volontari", "Volontari"],
          ["civile", "Ragazze e ragazzi in servizio civile"],
          ["tirocinanti", "Tirocinanti"],
          ["da-solo", "Da solo o da sola"],
        ],
        { description: MANY_ANSWERS, exclusive: ["da-solo"], ordered: true, required: false },
      ),
      single(
        "quanti",
        "Quante persone siete, più o meno, te compreso?",
        [
          ["2-5", "Da 2 a 5"],
          ["6-15", "Da 6 a 15"],
          ["oltre-15", "Più di 15"],
        ],
        {
          ordered: true,
          required: false,
          visibleWhen: includesAny("con-chi", "pagati", "volontari", "civile", "tirocinanti"),
        },
      ),
      single(
        "senza-volontari",
        "Se domani non ci fossero più volontari, questa attività potrebbe continuare?",
        [
          ["come-adesso", "Sì, come adesso"],
          ["di-meno", "Sì, ma si farebbe meno"],
          ["si-fermerebbe", "No, si fermerebbe"],
        ],
        { ordered: true, required: false, visibleWhen: includesAny("con-chi", "volontari") },
      ),
      single(
        "fuori-incarico",
        "Ti capita di fare cose che non rientrano nel tuo incarico?",
        [...frequency, ["nessun-incarico", "Non ho un incarico definito"]],
        { ordered: true, required: false },
      ),
      openQuestion(
        "quali-cose",
        "Che cosa, per esempio?",
        400,
        isOneOf("fuori-incarico", "spesso", "ogni-tanto"),
      ),
      single(
        "formazione",
        "Per le cose che ti chiedono di fare, hai avuto una formazione?",
        [
          ["pagata", "Sì, pagata e in orario di lavoro"],
          ["a-mie-spese", "Sì, ma nel mio tempo o a mie spese"],
          ["imparato-facendo", "No, ho imparato facendo"],
          ["non-serviva", "Non mi è servita"],
        ],
        { ordered: true, required: false },
      ),
      multiple("rendere-conto", "Di cosa devi rendere conto?", decisionAreas, {
        description: MANY_ANSWERS,
        exclusive: ["niente"],
        ordered: true,
        required: false,
      }),
      multiple("decidi", "Su cosa decidi davvero, anche insieme ad altri?", decisionAreas, {
        description: "Se puoi solo dare un parere, non contarlo. Puoi scegliere più risposte.",
        exclusive: ["niente"],
        ordered: true,
        required: false,
      }),
      single(
        "come-sai-decisioni",
        "Le decisioni che ti riguardano, come le vieni a sapere?",
        [
          ["prima-insieme", "Le discutiamo prima, insieme"],
          ["spiegate-dopo", "Ce le spiegano dopo che sono state prese"],
          ["a-cose-fatte", "Le scopro a cose fatte"],
          ["dipende", "Dipende"],
        ],
        { ordered: true, required: false },
      ),
    ],
  };
}

function resourcesSection(): Step {
  const together = ["parliamo", "decidiamo", "richiesta", "assemblea", "iniziative"];
  return {
    id: stepId("risorse-e-problemi"),
    title: "Risorse e problemi",
    visibleWhen: currently,
    fields: [
      multiple(
        "mancato",
        "Nell’ultimo anno cosa è mancato per fare bene l’attività?",
        [
          ["pagati", "Persone pagate"],
          ["volontari", "Volontari"],
          ["tempo", "Tempo"],
          ["soldi", "Soldi"],
          ["spazi", "Spazi"],
          ["materiali", "Materiali"],
          ["niente", "Niente"],
        ],
        { description: MANY_ANSWERS, exclusive: ["niente"], ordered: true, required: false },
      ),
      multiple(
        "come-avete-fatto",
        "Come avete fatto?",
        [
          ["ore-gratis", "Ore in più non pagate"],
          ["tasca-nostra", "Soldi di tasca nostra"],
          ["diviso-lavoro", "Ci siamo divisi il lavoro diversamente"],
          ["fatto-meno", "Abbiamo fatto meno o rinviato"],
          ["ottenuto", "Abbiamo chiesto e ottenuto risorse"],
        ],
        {
          description: MANY_ANSWERS,
          other: "Altro",
          ordered: true,
          required: false,
          visibleWhen: includesAny(
            "mancato",
            "pagati",
            "volontari",
            "tempo",
            "soldi",
            "spazi",
            "materiali",
          ),
        },
      ),
      multiple(
        "problemi",
        "Quando c’è un problema sulle condizioni di lavoro, come lo affrontate?",
        [
          ["parliamo", "Ne parliamo tra noi"],
          ["decidiamo", "Decidiamo insieme di cambiare qualcosa"],
          ["richiesta", "Facciamo una richiesta comune"],
          ["assemblea", "Facciamo un’assemblea"],
          ["iniziative", "Facciamo iniziative pubbliche"],
          ["ognuno", "Ognuno per conto suo"],
          ["niente", "Non facciamo niente"],
          ["nessun-problema", "Non ci sono stati problemi"],
        ],
        {
          description: MANY_ANSWERS,
          exclusive: ["niente", "nessun-problema"],
          ordered: true,
          required: false,
        },
      ),
      openQuestion(
        "racconto-problema",
        "Raccontaci un problema che avete affrontato insieme. Cosa avete fatto, e com’è finita?",
        600,
        includesAny("problemi", ...together),
      ),
    ],
  };
}

function peopleSection(): Step {
  return {
    id: stepId("colleghi-e-persone-che-seguite"),
    title: "Colleghi e persone che seguite",
    visibleWhen: currently,
    fields: [
      single(
        "altre-realta",
        "Parli mai di come si lavora con chi sta in altre realtà?",
        [
          ["spesso", "Spesso"],
          ["ogni-tanto", "Ogni tanto"],
          ["no-conosco", "No, anche se ne conosco"],
          ["no-nessuno", "No, non conosco nessuno"],
        ],
        { ordered: true, required: false },
      ),
      single(
        "richieste-persone",
        "Le persone che seguite ti chiedono cose che vanno oltre quello che è previsto?",
        [...frequency, ["nessun-contatto", "Non ho contatti diretti con loro"]],
        {
          description:
            "Utenti, ragazzi, famiglie, chi frequenta lo spazio: le persone per cui fate questa attività.",
          ordered: true,
          required: false,
        },
      ),
      single(
        "chi-decide",
        "Quando succede, chi decide di solito cosa fare?",
        [
          ["io", "Io"],
          ["gruppo", "Il gruppo di lavoro"],
          ["responsabile", "Un responsabile o la direzione"],
          ["istituzione", "Un’istituzione, per esempio il Comune"],
          ["regole", "Le regole del progetto"],
          ["insieme", "Noi, insieme a chi ce l’ha chiesto"],
          ["nessuno", "Nessuno: la richiesta resta lì"],
          ["non-so", "Non lo so"],
        ],
        {
          ordered: true,
          required: false,
          visibleWhen: isOneOf("richieste-persone", "spesso", "ogni-tanto"),
        },
      ),
      single(
        "organizzati-insieme",
        "Ti è capitato di organizzarti insieme alle persone che seguite per cambiare qualcosa?",
        [
          ["si", "Sì"],
          ["no", "No"],
        ],
        { ordered: true, required: false },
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
      multiple(
        "perche-continui",
        "Perché continui a farlo?",
        [
          ["reddito", "Il reddito"],
          ["futuro", "Per il lavoro futuro"],
          ["esperienza", "Esperienza e competenze"],
          ["valori", "I miei valori"],
          ["piace", "Mi piace"],
          ["quartiere", "Il quartiere"],
          ["persone", "Le persone"],
          ["responsabilita", "Sento una responsabilità"],
          ["nessuna-alternativa", "Non ho alternative"],
        ],
        {
          description: "Al massimo tre risposte.",
          maxSelections: 3,
          other: "Altro",
          ordered: true,
          required: false,
        },
      ),
      multiple(
        "cosa-cambieresti",
        "Cosa cambieresti per prima cosa?",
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
        {
          description: "Al massimo due risposte.",
          exclusive: ["niente"],
          maxSelections: 2,
          other: "Altro",
          ordered: true,
          required: false,
        },
      ),
    ],
  };
}

function aboutYouSection(): Step {
  return {
    id: stepId("su-di-te"),
    title: "Su di te",
    description: "Puoi saltare queste domande.",
    fields: [
      multiple(
        "altre-attivita",
        "Fai altre attività nel sociale a Modena, oltre a questa?",
        [
          ["pagate", "Sì, pagate"],
          ["volontariato", "Sì, di volontariato"],
          ["no", "No"],
        ],
        {
          description: MANY_ANSWERS,
          exclusive: ["no"],
          ordered: true,
          required: false,
          visibleWhen: currently,
        },
      ),
      single(
        "dove-abiti",
        "Abiti vicino a dove fai, o facevi, questa attività?",
        [
          ["stessa-zona", "Sì, nella stessa zona"],
          ["zona-vicina", "In una zona vicina"],
          ["altra-parte", "In un’altra parte di Modena"],
          ["fuori-modena", "Fuori Modena"],
        ],
        { ordered: true, required: false },
      ),
      multiple(
        "di-cosa-vivi",
        "Di cosa vivi?",
        [
          ["sociale", "Il lavoro nel sociale"],
          ["altri-lavori", "Altri lavori"],
          ["pensione", "Pensione"],
          ["sussidi", "Borsa di studio o sussidi"],
          ["aiuto", "Aiuto di altre persone"],
          ["risparmi", "Risparmi"],
          NO_ANSWER,
        ],
        { description: MANY_ANSWERS, exclusive: [NO_ANSWER[0]], ordered: true, required: false },
      ),
      single(
        "eta",
        "Quanti anni hai?",
        [
          ["18-24", "18–24"],
          ["25-34", "25–34"],
          ["35-44", "35–44"],
          ["45-54", "45–54"],
          ["55-64", "55–64"],
          ["65-oltre", "65 o più"],
          NO_ANSWER,
        ],
        { ordered: true, required: false },
      ),
      single(
        "genere",
        "In quale genere ti riconosci?",
        [["donna", "Donna"], ["uomo", "Uomo"], ["non-binario", "Non binario"], NO_ANSWER],
        { other: "Altro", ordered: true, required: false },
      ),
    ],
  };
}

function questionsSection(): Step {
  return {
    id: stepId("le-tue-domande"),
    title: "Le tue domande",
    fields: [
      openQuestion(
        "domanda-altre-realta",
        "Se potessi fare una domanda a chi fa il tuo lavoro in un’altra realtà, cosa chiederesti?",
        600,
      ),
      openQuestion(
        "cosa-non-abbiamo-chiesto",
        "C’è qualcosa che non ti abbiamo chiesto e che dovremmo sapere?",
        1500,
      ),
    ],
  };
}

function contactSection(): Step {
  const wantsContact = includesAny("interessi", "risultati", "chiacchierata", "incontro");
  return {
    id: stepId("restiamo-in-contatto"),
    title: "Restiamo in contatto",
    fields: [
      multiple(
        "interessi",
        "Cosa ti interessa?",
        [
          ["risultati", "Ricevere i risultati"],
          ["chiacchierata", "Fare una chiacchierata con noi"],
          ["incontro", "Partecipare a un incontro con chi lavora in altre realtà"],
          ["niente", "Niente, grazie"],
        ],
        { description: MANY_ANSWERS, exclusive: ["niente"], ordered: true },
      ),
      single(
        "canale",
        "Per la chiacchierata o l’incontro, come ti contattiamo?",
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
      baseField(
        "uso-recapito",
        "information",
        "Se ci lasci un recapito, le tue risposte non sono più anonime per noi. Le leggiamo solo noi e non le pubblichiamo mai una per una. Usiamo il recapito solo per questa inchiesta: per farlo cancellare scrivi a middlewaremodena@gmail.com.",
        { required: false, visibleWhen: wantsContact },
      ),
    ],
  };
}

export function buildLavoroSocialeV5Definition() {
  return {
    version: 1,
    copy: {
      ...baseCopy,
      introduction: [
        "Middleware sta facendo un’inchiesta sul lavoro sociale a Modena. Vogliamo capire come si lavora: tempi, compensi, responsabilità, chi decide.",
        "È per chi ha almeno 18 anni e lavora o fa volontariato, servizio civile o tirocinio in attività educative, di cura, culturali o di aggregazione. Non contare la militanza politica.",
        "Servono una decina di minuti. I risultati li discutiamo con chi vuole partecipare.",
      ].join("\n\n"),
      privacyNotice:
        "Non scrivere nomi o dettagli che rendano riconoscibile qualcuno. Pubblichiamo solo risultati complessivi, mai le singole risposte. Alla fine puoi lasciarci e-mail o telefono, se vuoi.",
      resumeMessage: "Hai già iniziato a rispondere: riprendi da dove avevi lasciato.",
      alreadySubmittedMessage: "Hai già risposto a questo questionario. Grazie.",
      successTitle: "Grazie",
      successMessage:
        "Grazie. Se ci hai lasciato un recapito, ti contattiamo noi. I risultati li trovi su Middleware.",
      completionCtaLabel: "Torna a Middleware",
      completionCtaHref: "/",
    },
    steps: [
      startSection(),
      activitySection(),
      placeSection(),
      stoppedSection(),
      timeAndMoneySection(),
      askedMoreSection(),
      tasksSection(),
      resourcesSection(),
      peopleSection(),
      motivesSection(),
      aboutYouSection(),
      questionsSection(),
      contactSection(),
    ],
  };
}

export const lavoroSocialeV5Questionnaire = {
  id: stableId("questionnaire:main"),
  title: "Il lavoro sociale a Modena",
  slug: LAVORO_SOCIALE_V5_SLUG,
  definition: buildLavoroSocialeV5Definition(),
};

export function createLavoroSocialeV5Sql() {
  return createQuestionnaireUpsertSql([lavoroSocialeV5Questionnaire]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.stdout.write(createLavoroSocialeV5Sql());
}
