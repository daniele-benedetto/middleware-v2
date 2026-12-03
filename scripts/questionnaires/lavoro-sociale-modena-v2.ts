import { pathToFileURL } from "node:url";

import {
  baseCopy,
  createQuestionnaireBuilder,
  createQuestionnaireUpsertSql,
  NO_ANSWER,
} from "./builder.ts";

import type { Step } from "./builder.ts";

export const LAVORO_SOCIALE_V2_SLUG = "lavoro-sociale-modena-v2";

const {
  stableId,
  fieldId,
  optionId,
  alternativeId,
  stepId,
  isOneOf,
  isNoneOf,
  includesAny,
  includesAll,
  single,
  multiple,
  decimal,
  text,
  contactStep,
} = createQuestionnaireBuilder("middleware:lavoro-sociale-modena-v2");

export { alternativeId, fieldId, optionId };

const VOLUNTEER = "volontariato";

const notVolunteer = isNoneOf("situazione", VOLUNTEER);

const situations = [
  ["dipendente-indeterminato", "Dipendente a tempo indeterminato"],
  ["dipendente-determinato", "Dipendente a tempo determinato"],
  ["dipendente-altro", "Dipendente con un altro tipo di contratto"],
  ["dipendente-nonso", "Dipendente, non conosco il mio contratto"],
  ["collaborazione", "Collaborazione"],
  ["piva", "Partita IVA"],
  ["occasionale", "Lavoro autonomo occasionale"],
  [VOLUNTEER, "Volontariato"],
  ["civile", "Servizio civile"],
  ["tirocinio", "Tirocinio o stage"],
] as const;

const agreement = [
  ["per-niente", "Per niente"],
  ["poco", "Poco"],
  ["abbastanza", "Abbastanza"],
] as const;

const frequency = [
  ["mai", "Mai"],
  ["a-volte", "A volte"],
  ["spesso", "Spesso"],
  ["sempre", "Sempre o quasi"],
] as const;

const resources = [
  ["soldi", "Soldi"],
  ["personale", "Personale"],
  ["tempo", "Tempo"],
  ["spazi", "Spazi"],
  ["strumenti", "Strumenti e materiali"],
  ["sufficienti", "Le risorse sono sufficienti"],
  ["nonso", "Non lo so"],
] as const;

function workSection(): Step {
  const continues = isNoneOf("attivita-attuale", "mai");
  return {
    id: stepId("cosa-fai"),
    title: "Che cosa fai e dove lavori",
    endWhen: isOneOf("attivita-attuale", "mai"),
    fields: [
      single(
        "attivita-attuale",
        "Lavori o fai attività nel sociale a Modena?",
        [
          ["si", "Sì"],
          ["smesso-meno-1", "No, ho smesso da meno di un anno"],
          ["smesso-1-3", "No, ho smesso da uno a meno di tre anni"],
          ["smesso-3-oltre", "No, ho smesso da tre anni o più"],
          ["mai", "No, non ho mai lavorato o fatto attività nel sociale a Modena"],
        ],
        { ordered: true },
      ),
      multiple(
        "cosa-fai",
        "Che cosa fai nel sociale?",
        [
          ["educazione", "Educazione e formazione"],
          ["assistenza", "Assistenza e cura"],
          ["ascolto", "Ascolto, accompagnamento e orientamento"],
          ["mediazione", "Mediazione linguistica e culturale"],
          ["accoglienza", "Accoglienza e attività di strada"],
          ["cultura", "Attività culturali, ricreative o sportive"],
          ["spazi", "Gestione di spazi e organizzazione di iniziative"],
          ["progettazione", "Progettazione e coordinamento"],
          ["amministrazione", "Amministrazione e comunicazione"],
        ],
        { other: "Altro", visibleWhen: continues },
      ),
      single("situazione", "Qual è la tua situazione lavorativa?", situations, {
        other: "Altro",
        visibleWhen: continues,
      }),
      single(
        "tipo-realta",
        "In che tipo di realtà lavori?",
        [
          ["cooperativa", "Cooperativa sociale"],
          ["aps", "Associazione di promozione sociale (APS)"],
          ["odv", "Organizzazione di volontariato (ODV)"],
          ["associazione", "Altra associazione"],
          ["fondazione", "Fondazione"],
          ["impresa", "Altra impresa sociale"],
          ["pubblico", "Ente pubblico"],
          ["informale", "Gruppo informale"],
          ["nonso", "Non lo so"],
        ],
        { other: "Altro", visibleWhen: continues },
      ),
      text("zone-lavoro", "In quali zone di Modena lavori?", 300, {
        description: "Puoi indicare più zone.",
        required: true,
        visibleWhen: continues,
      }),
      multiple(
        "altre-attivita",
        "Oltre a questo lavoro, svolgi altre attività nel sociale?",
        [
          ["retribuito", "Sì, altro lavoro retribuito"],
          ["volontariato", "Sì, volontariato"],
          ["civile-tirocinio", "Sì, servizio civile o tirocinio"],
          ["no", "No"],
        ],
        {
          description:
            "Considera anche quelle che svolgi nello stesso ente, ma in un altro servizio o con un altro ruolo.",
          other: "Altro",
          exclusive: ["no"],
          visibleWhen: continues,
        },
      ),
    ],
  };
}

function conditionsSection(): Step {
  return {
    id: stepId("condizioni"),
    title: "In quali condizioni lavori",
    fields: [
      decimal(
        "ore-previste",
        "Quante ore dovresti lavorare alla settimana secondo il contratto o gli accordi?",
        [
          ["non-definito", "Non ho un orario definito"],
          ["nonso", "Non lo so"],
        ],
        { visibleWhen: notVolunteer },
      ),
      decimal(
        "ore-effettive",
        "Quante ore lavori effettivamente in una settimana normale?",
        [["non-stimabile", "Non riesco a stimarle"]],
        {
          description:
            "Considera anche preparazione delle attività, riunioni, formazione, telefonate, messaggi e spostamenti tra sedi di lavoro.",
        },
      ),
      decimal(
        "ore-non-pagate",
        "Quante ore in più lavori ogni settimana senza che ti vengano pagate o fatte recuperare?",
        [
          ["non-concordato", "Non ho un orario concordato"],
          ["non-stimabile", "Non riesco a stimarle"],
        ],
        {
          description: "Se non ci sono ore in più non riconosciute, indica 0.",
          visibleWhen: notVolunteer,
        },
      ),
      single(
        "compenso",
        "Quanto ricevi al mese per questo lavoro?",
        [
          ["nessuno", "Non ricevo un compenso"],
          ["meno-500", "Meno di 500 €"],
          ["500-999", "500-999 €"],
          ["1000-1499", "1.000-1.499 €"],
          ["1500-1999", "1.500-1.999 €"],
          ["2000-2499", "2.000-2.499 €"],
          ["2500-oltre", "2.500 € o più"],
          ["non-stimabile", "Non riesco a stimarlo"],
          NO_ANSWER,
        ],
        {
          description:
            "Indica il netto se sei dipendente o collaboratore, il lordo se lavori in autonomia. Per servizio civile e tirocinio considera l'assegno o l'indennità.",
          required: false,
          ordered: true,
          visibleWhen: notVolunteer,
        },
      ),
      single(
        "rimborso-spese",
        "Ti vengono rimborsate le spese che sostieni per fare volontariato?",
        [
          ["tutte", "Sì, tutte"],
          ["in-parte", "Solo in parte"],
          ["no", "No"],
          ["nessuna-spesa", "Non sostengo spese"],
        ],
        { visibleWhen: isOneOf("situazione", VOLUNTEER) },
      ),
      single(
        "pagato-abbastanza",
        "Pensi di essere pagato abbastanza per il lavoro che fai?",
        [...agreement, ["del-tutto", "Del tutto"]],
        { ordered: true, visibleWhen: notVolunteer },
      ),
      multiple(
        "continuita",
        "Da cosa dipende la possibilità di continuare il lavoro che fai?",
        [
          ["stabile", "Il mio lavoro è stabile"],
          ["rinnovo-contratto", "Dal rinnovo del contratto o dell'incarico"],
          ["rinnovo-progetti", "Dal rinnovo dei progetti o dei finanziamenti"],
          ["altri-incarichi", "Dalla possibilità di trovare altri incarichi"],
          ["disponibilita", "Dalla mia disponibilità personale"],
          ["nonso", "Non lo so"],
        ],
        { other: "Altro", exclusive: ["nonso"] },
      ),
      single(
        "altre-mansioni",
        "Ti capita di fare cose che non rientrano nelle mansioni previste dal tuo ruolo?",
        [...frequency, ["non-definite", "Le mie mansioni non sono definite"]],
        { ordered: true },
      ),
      multiple(
        "riconoscimento",
        "Al di là del compenso, quali aspetti del tuo lavoro senti poco riconosciuti?",
        [
          ["competenze", "Le mie competenze"],
          ["attivita", "Le attività che svolgo"],
          ["responsabilita", "Le responsabilità che mi assumo"],
          ["esperienza", "L'esperienza che ho maturato"],
          ["rapporti", "Il lavoro che faccio per mantenere i rapporti con le persone"],
          ["riconosciuto", "Mi sento riconosciuto per il lavoro che faccio"],
        ],
        { other: "Altro", exclusive: ["riconosciuto"] },
      ),
      multiple(
        "rischi",
        "Quali di queste situazioni incontri durante il lavoro?",
        [
          ["salute-fisica", "Rischi per la mia salute fisica"],
          ["stress", "Situazioni di forte stress"],
          ["minacce", "Minacce o aggressioni"],
          ["senza-supporto", "Situazioni pericolose senza il supporto necessario"],
          ["nessuna", "Nessuna di queste"],
          NO_ANSWER,
        ],
        { other: "Altro", exclusive: ["nessuna", NO_ANSWER[0]] },
      ),
    ],
  };
}

function divisionOfWork(key: string, groupKey: string, group: string, groupPlural: string) {
  return multiple(
    key,
    `Come si dividono il lavoro le persone retribuite e ${group}?`,
    [
      ["diverse", "Svolgono attività diverse"],
      ["stesse", "Svolgono le stesse attività, insieme o separatamente"],
      ["aiutano-retribuiti", `${groupPlural} aiutano i lavoratori retribuiti`],
      ["retribuiti-aiutano", `I lavoratori retribuiti aiutano ${group}`],
      [
        "sostituiscono-retribuiti",
        `${groupPlural} sostituiscono i lavoratori retribuiti quando mancano`,
      ],
      ["retribuiti-sostituiscono", `I lavoratori retribuiti sostituiscono ${group} quando mancano`],
      ["nonso", "Non lo so"],
    ],
    {
      other: "Altro",
      exclusive: ["nonso"],
      visibleWhen: includesAll("con-chi", "retribuiti", groupKey),
    },
  );
}

function organizationSection(): Step {
  return {
    id: stepId("organizzazione"),
    title: "Come è organizzato il tuo lavoro",
    fields: [
      multiple(
        "con-chi",
        "Chi fa parte del tuo gruppo di lavoro?",
        [
          ["retribuiti", "Lavoratori retribuiti"],
          ["volontari", "Volontari"],
          ["civile", "Persone in servizio civile"],
          ["tirocinanti", "Tirocinanti o stagisti"],
          ["enti", "Persone di altri enti"],
          ["solo", "Lavoro da solo"],
        ],
        { description: "Considera anche il tuo ruolo.", other: "Altro", exclusive: ["solo"] },
      ),
      divisionOfWork("divisione-volontari", "volontari", "i volontari", "I volontari"),
      divisionOfWork(
        "divisione-civile",
        "civile",
        "le persone in servizio civile",
        "Le persone in servizio civile",
      ),
      multiple(
        "responsabilita",
        "Di cosa sei responsabile nel tuo lavoro?",
        [
          ["organizzazione", "Organizzazione delle attività"],
          ["compiti", "Distribuzione dei compiti"],
          ["rapporti", "Rapporti con le persone"],
          ["imprevisti", "Gestione di problemi e imprevisti"],
          ["obiettivi", "Raggiungimento degli obiettivi"],
          ["soldi", "Gestione dei soldi a disposizione"],
          ["nessuna", "Non ho responsabilità specifiche"],
        ],
        { other: "Altro", exclusive: ["nessuna"] },
      ),
      single(
        "imprevisti",
        "Quando c'è un imprevisto, puoi decidere come affrontarlo?",
        [
          ["da-solo", "Sì, posso decidere da solo"],
          ["colleghi", "Decido insieme ai colleghi"],
          ["autorizzazione", "Devo chiedere l'autorizzazione a un responsabile"],
          ["non-posso", "Non posso decidere direttamente"],
          ["dipende", "Dipende dalla situazione"],
        ],
        { description: "Indica cosa succede più spesso." },
      ),
      multiple(
        "decisioni",
        "Su quali aspetti del tuo lavoro puoi prendere decisioni, da solo o insieme ad altri?",
        [
          ["orari", "Gli orari"],
          ["organizzazione", "L'organizzazione delle attività"],
          ["compiti", "La distribuzione dei compiti"],
          ["obiettivi", "Gli obiettivi del servizio o del progetto"],
          ["soldi", "Come vengono utilizzati i soldi"],
          ["nessuno", "Nessuno di questi"],
        ],
        { other: "Altro", exclusive: ["nessuno"] },
      ),
      multiple("risorse", "Quali risorse ti capita che non siano sufficienti?", resources, {
        exclusive: ["sufficienti", "nonso"],
      }),
      multiple(
        "risorse-conseguenze",
        "Quando le risorse non bastano, cosa succede?",
        [
          ["cambiamo", "Cambiamo il modo di lavorare"],
          ["riduciamo", "Riduciamo o sospendiamo alcune attività"],
          ["altri-compiti", "Mi faccio carico di altri compiti"],
          ["piu-tempo", "Dedico più tempo al lavoro"],
          ["altre-persone", "Vengono coinvolte altre persone"],
          ["tasca-mia", "Sostengo delle spese di tasca mia"],
          ["senza-risposta", "Alcune richieste rimangono senza risposta"],
        ],
        {
          other: "Altro",
          visibleWhen: includesAny("risorse", "soldi", "personale", "tempo", "spazi", "strumenti"),
        },
      ),
      multiple(
        "formazione",
        "Nel tuo lavoro sono previsti corsi di formazione?",
        [
          ["obbligatori", "Sì, obbligatori"],
          ["facoltativi", "Sì, facoltativi"],
          ["per-conto-mio", "Seguo corsi per conto mio"],
          ["no", "No"],
          ["nonso", "Non lo so"],
        ],
        { exclusive: ["no", "nonso"] },
      ),
    ],
  };
}

const conflicts = [
  ["colleghi", "Colleghi"],
  ["coordinatori", "Coordinatori o responsabili"],
  ["direzione", "Direzione dell'ente"],
  ["persone", "Persone a cui si rivolgono le attività"],
  ["quartiere", "Abitanti o commercianti del quartiere"],
  ["realta", "Altre realtà sociali"],
  ["non-capita", "Non mi capita"],
  NO_ANSWER,
] as const;

function experienceSection(): Step {
  return {
    id: stepId("come-vivi"),
    title: "Come vivi il tuo lavoro",
    fields: [
      multiple(
        "motivazioni",
        "Perché lavori o fai attività nel sociale?",
        [
          ["lavoro", "Mi piace il lavoro che faccio"],
          ["persone", "Mi piace lavorare con le persone"],
          ["valori", "È un lavoro in cui ritrovo i miei valori"],
          ["territorio", "Mi interessa il territorio"],
          ["studi", "È legato a quello che ho studiato"],
          ["guadagno", "Ho bisogno di guadagnare"],
          ["nessuna-alternativa", "Non ho trovato altre possibilità di lavoro"],
          ["esperienza", "Voglio fare esperienza"],
          ["rapporti", "Per i rapporti che ho costruito con le persone"],
          ["responsabilita", "Mi sento responsabile nei confronti delle persone o delle attività"],
        ],
        { description: "Puoi scegliere fino a tre risposte.", other: "Altro", maxSelections: 3 },
      ),
      single(
        "soddisfazione",
        "Quanto sei soddisfatto del lavoro che fai?",
        [...agreement, ["molto", "Molto"]],
        { ordered: true },
      ),
      single(
        "fiducia",
        "Quanto spesso, per riuscire a fare il tuo lavoro, hai bisogno di costruire e mantenere rapporti di fiducia con le persone?",
        frequency,
        { ordered: true },
      ),
      single(
        "parlare-colleghi",
        "Riesci a parlare con i colleghi dei problemi legati alle tue condizioni di lavoro?",
        [
          ["si", "Sì"],
          ["in-parte", "Solo in parte"],
          ["no", "No"],
          ["solo", "Lavoro da solo"],
        ],
      ),
      multiple(
        "conflitti",
        "Con chi ti capita di avere tensioni o conflitti legati al tuo lavoro?",
        conflicts,
        { other: "Altro", exclusive: ["non-capita", NO_ANSWER[0]] },
      ),
    ],
  };
}

function territorySection(): Step {
  return {
    id: stepId("territorio"),
    title: "Il tuo lavoro e il territorio",
    fields: [
      multiple(
        "rapporti-territorio",
        "Con quali persone o realtà del territorio hai rapporti attraverso il tuo lavoro?",
        [
          ["abitanti", "Abitanti"],
          ["commercianti", "Commercianti"],
          ["comitati", "Comitati di quartiere e gruppi informali"],
          ["associazioni", "Associazioni e cooperative"],
          ["scuole", "Scuole"],
          ["servizi", "Servizi sociali e sanitari"],
          ["nessuna", "Nessuna di queste"],
        ],
        { other: "Altro", exclusive: ["nessuna"] },
      ),
      multiple(
        "richieste-extra",
        "Quando ricevi richieste che non rientrano nelle attività previste dal servizio o dal progetto, cosa succede?",
        [
          ["attivita-esistenti", "Cerchiamo di rispondere attraverso le attività esistenti"],
          ["modifichiamo", "Modifichiamo le attività previste"],
          ["personalmente", "Me ne occupo anche al di fuori delle mie mansioni"],
          ["insieme", "Cerchiamo una soluzione insieme alle persone interessate"],
          ["responsabili", "Ne parliamo con i responsabili"],
          ["indirizziamo", "Indirizziamo le persone verso altri servizi"],
          ["istituzioni", "Portiamo le richieste all'attenzione delle istituzioni"],
          ["senza-risposta", "Le richieste rimangono senza risposta"],
          ["non-capita", "Non mi capita di ricevere queste richieste"],
          ["nessun-rapporto", "Non ho rapporti diretti con le persone"],
        ],
        { other: "Altro", exclusive: ["non-capita", "nessun-rapporto"] },
      ),
      multiple(
        "istituzioni",
        "Che rapporti hai con le istituzioni pubbliche attraverso il tuo lavoro?",
        [
          ["incontri", "Partecipo a incontri e riunioni"],
          ["progettazione", "Collaboro alla progettazione delle attività"],
          ["servizi", "Lavoro insieme ai servizi pubblici"],
          ["finanziamenti", "Mi occupo di finanziamenti o rendicontazione"],
          ["segnalo", "Segnalo problemi o richieste delle persone"],
          ["conosco", "Non ho rapporti diretti, ma conosco quelli del mio ente"],
          ["non-conosco", "Non ho rapporti diretti e non conosco quelli del mio ente"],
        ],
        { other: "Altro", exclusive: ["conosco", "non-conosco"] },
      ),
    ],
  };
}

function aboutYouSection(): Step {
  return {
    id: stepId("su-di-te"),
    title: "Qualcosa su di te",
    fields: [
      single(
        "eta",
        "Quanti anni hai?",
        [
          ["meno-18", "Meno di 18"],
          ["18-24", "18-24"],
          ["25-34", "25-34"],
          ["35-44", "35-44"],
          ["45-54", "45-54"],
          ["55-64", "55-64"],
          ["65-oltre", "65 o più"],
          NO_ANSWER,
        ],
        { required: false, ordered: true },
      ),
      single(
        "genere",
        "In quale genere ti riconosci?",
        [["donna", "Donna"], ["uomo", "Uomo"], ["non-binario", "Non binario"], NO_ANSWER],
        { required: false, other: "Altro" },
      ),
      single(
        "titolo-studio",
        "Qual è il tuo titolo di studio?",
        [
          ["nessuno", "Nessun titolo di studio"],
          ["elementare", "Licenza elementare"],
          ["media", "Licenza media"],
          ["qualifica", "Qualifica professionale"],
          ["diploma", "Diploma"],
          ["triennale", "Laurea triennale"],
          ["magistrale", "Laurea magistrale o a ciclo unico"],
          ["post-laurea", "Titolo post-laurea"],
          NO_ANSWER,
        ],
        { required: false, ordered: true, other: "Altro" },
      ),
      single("residenza", "Dove abiti?", [
        ["modena", "A Modena"],
        ["fuori", "Fuori Modena"],
        NO_ANSWER,
      ]),
      single(
        "anzianita",
        "Da quanto tempo lavori o fai attività nel sociale?",
        [
          ["meno-1", "Meno di un anno"],
          ["1-3", "Da 1 a meno di 3 anni"],
          ["3-5", "Da 3 a meno di 5 anni"],
          ["5-10", "Da 5 a meno di 10 anni"],
          ["10-oltre", "10 anni o più"],
        ],
        { description: "Considera anche le esperienze precedenti.", ordered: true },
      ),
    ],
  };
}

function closingSection(): Step {
  return {
    id: stepId("conclusione"),
    title: "Prima di concludere",
    fields: [
      text(
        "racconto",
        "C'è qualcosa del tuo lavoro che non ti abbiamo chiesto e che vorresti raccontarci?",
        3000,
      ),
    ],
  };
}

export function buildLavoroSocialeV2Definition() {
  return {
    version: 1,
    copy: {
      ...baseCopy,
      introduction: [
        "Lavori, fai volontariato o hai svolto attività nel sociale a Modena?",
        "Come redazione di Middleware.media stiamo portando avanti un'inchiesta sul lavoro sociale in città. Ci interessa conoscere la tua esperienza, qualsiasi sia il tuo ruolo o la realtà in cui lavori.",
        "Se svolgi più attività o hai più ruoli, pensa al lavoro a cui dedichi più tempo a Modena. Se non lavori più nel sociale in città, pensa alla tua ultima esperienza.",
      ].join("\n\n"),
      privacyNotice:
        "Usiamo le risposte solo per questa inchiesta e ne pubblichiamo solo dati aggregati. Alla fine puoi scegliere se lasciarci un recapito: lo usiamo soltanto per ricontattarti nell'ambito di questa inchiesta.",
      successTitle: "Grazie",
      successMessage: "Grazie per aver condiviso la tua esperienza.",
      completionCtaLabel: "Torna alla rivista",
      completionCtaHref: "/",
    },
    steps: [
      workSection(),
      conditionsSection(),
      organizationSection(),
      experienceSection(),
      territorySection(),
      aboutYouSection(),
      closingSection(),
      contactStep({
        question:
          "Vuoi che ti ricontattiamo per approfondire la tua esperienza o partecipare ai prossimi momenti di confronto?",
        usage: "Il tuo recapito sarà utilizzato soltanto nell'ambito di questa inchiesta.",
      }),
    ],
  };
}

export const lavoroSocialeV2Questionnaire = {
  id: stableId("questionnaire:main"),
  title: "Il lavoro sociale a Modena",
  slug: LAVORO_SOCIALE_V2_SLUG,
  definition: buildLavoroSocialeV2Definition(),
};

export function createLavoroSocialeV2Sql() {
  return createQuestionnaireUpsertSql([lavoroSocialeV2Questionnaire]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.stdout.write(createLavoroSocialeV2Sql());
}
