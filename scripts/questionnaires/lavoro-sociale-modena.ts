import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";

type ConditionValue = string | string[] | number;
type Condition = { fieldId: string; operator: string; value?: ConditionValue };
type Rule = Condition | { match: "all" | "any"; conditions: Condition[] };
type Option = { id: string; label: string; visibleWhen?: Rule; exclusive?: true };
type Field = { id: string; type: string; label: string } & Record<string, unknown>;
type Step = { id: string; title: string; description?: string; endWhen?: Rule; fields: Field[] };
type OptionEntry = readonly [key: string, label: string];
type FieldSettings = {
  description?: string;
  required?: boolean;
  visibleWhen?: Rule;
};
type ChoiceSettings = FieldSettings & {
  other?: string;
  ordered?: boolean;
  maxSelections?: number;
  exclusive?: readonly string[];
};

const OTHER_OPTION_ID = "ffffffff-ffff-4fff-8fff-ffffffffffff";
const OTHER_KEY = "altro";
const NAMESPACE = "middleware:lavoro-sociale-modena";

export const LAVORO_SOCIALE_SLUG = "lavoro-sociale-modena";
export const LAVORO_SOCIALE_CONTACT_SLUG = "lavoro-sociale-modena-contatti";

function stableId(key: string) {
  const hex = createHash("sha256").update(`${NAMESPACE}:${key}`).digest("hex");
  const variant = ((Number.parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `5${hex.slice(13, 16)}`,
    `${variant}${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join("-");
}

export function fieldId(key: string) {
  return stableId(`field:${key}`);
}

export function optionId(fieldKey: string, key: string) {
  return key === OTHER_KEY ? OTHER_OPTION_ID : stableId(`option:${fieldKey}:${key}`);
}

function stepId(key: string) {
  return stableId(`step:${key}`);
}

export function alternativeId(fieldKey: string, key: string) {
  return stableId(`alternative:${fieldKey}:${key}`);
}

function gridItemId(fieldKey: string, kind: "row" | "column", key: string) {
  return stableId(`${kind}:${fieldKey}:${key}`);
}

function isOneOf(fieldKey: string, ...keys: string[]): Condition {
  return {
    fieldId: fieldId(fieldKey),
    operator: "isOneOf",
    value: keys.map((key) => optionId(fieldKey, key)),
  };
}

function isNoneOf(fieldKey: string, ...keys: string[]): Condition {
  return {
    fieldId: fieldId(fieldKey),
    operator: "isNoneOf",
    value: keys.map((key) => optionId(fieldKey, key)),
  };
}

function includesAny(fieldKey: string, ...keys: string[]): Condition {
  return {
    fieldId: fieldId(fieldKey),
    operator: "includesAny",
    value: keys.map((key) => optionId(fieldKey, key)),
  };
}

function includesAll(fieldKey: string, ...keys: string[]): Condition {
  return {
    fieldId: fieldId(fieldKey),
    operator: "includesAll",
    value: keys.map((key) => optionId(fieldKey, key)),
  };
}

function selectedAtLeast(fieldKey: string, count: number): Condition {
  return { fieldId: fieldId(fieldKey), operator: "selectedAtLeast", value: count };
}

function allOf(...conditions: Condition[]): Rule {
  return { match: "all", conditions };
}

function keysExcept(entries: readonly OptionEntry[], ...excluded: string[]) {
  return [...entries.map(([key]) => key).filter((key) => !excluded.includes(key)), OTHER_KEY];
}

function baseField(key: string, type: string, label: string, settings: FieldSettings) {
  return {
    id: fieldId(key),
    type,
    label,
    ...(settings.description ? { description: settings.description } : {}),
    required: settings.required ?? true,
    publicResults: false,
    ...(settings.visibleWhen ? { visibleWhen: settings.visibleWhen } : {}),
  };
}

function choice(
  type: "singleChoice" | "multipleChoice",
  key: string,
  label: string,
  entries: readonly OptionEntry[],
  settings: ChoiceSettings = {},
): Field {
  return {
    ...baseField(key, type, label, settings),
    options: entries.map(([optionKey, optionLabel]) => ({
      id: optionId(key, optionKey),
      label: optionLabel,
      ...(settings.exclusive?.includes(optionKey) ? { exclusive: true } : {}),
    })),
    ...(settings.ordered ? { resultsOrder: "definition" } : {}),
    ...(settings.other === undefined
      ? {}
      : {
          allowOther: true,
          ...(settings.other === "Altro" ? {} : { otherLabel: settings.other }),
        }),
    ...(settings.maxSelections === undefined ? {} : { maxSelections: settings.maxSelections }),
  };
}

function single(
  key: string,
  label: string,
  entries: readonly OptionEntry[],
  settings?: ChoiceSettings,
) {
  return choice("singleChoice", key, label, entries, settings);
}

function multiple(
  key: string,
  label: string,
  entries: readonly OptionEntry[],
  settings?: ChoiceSettings,
) {
  return choice("multipleChoice", key, label, entries, settings);
}

function piped(
  type: "singleChoice" | "multipleChoice",
  key: string,
  label: string,
  sourceKey: string,
  entries: readonly OptionEntry[],
  otherLabel: string,
  settings: FieldSettings,
): Field {
  const options: Option[] = [...entries, [OTHER_KEY, otherLabel] as const].map(
    ([optionKey, optionLabel]) => ({
      id: stableId(`option:${key}:${optionKey}`),
      label: optionLabel,
      visibleWhen: includesAny(sourceKey, optionKey),
    }),
  );
  return { ...baseField(key, type, label, settings), options };
}

function integer(
  key: string,
  label: string,
  min: number,
  max: number,
  settings: FieldSettings = {},
) {
  return {
    ...baseField(key, "integer", label, settings),
    min,
    max,
    integerVisualization: "histogram",
  };
}

function decimal(
  key: string,
  label: string,
  alternatives: readonly OptionEntry[],
  settings: FieldSettings = {},
): Field {
  return {
    ...baseField(key, "decimal", label, settings),
    min: 0,
    max: 168,
    ...(alternatives.length === 0
      ? {}
      : {
          alternatives: alternatives.map(([alternativeKey, alternativeLabel]) => ({
            id: alternativeId(key, alternativeKey),
            label: alternativeLabel,
          })),
        }),
  };
}

function text(key: string, label: string, maxLength: number, settings: FieldSettings = {}): Field {
  return {
    ...baseField(key, maxLength > 300 ? "textarea" : "text", label, {
      required: false,
      ...settings,
    }),
    maxLength,
  };
}

function information(key: string, label: string, description?: string): Field {
  return baseField(key, "information", label, { required: false, description });
}

function grid(
  key: string,
  label: string,
  rows: readonly OptionEntry[],
  columns: readonly OptionEntry[],
  settings: FieldSettings = {},
): Field {
  return {
    ...baseField(key, "grid", label, settings),
    rows: rows.map(([rowKey, rowLabel]) => ({
      id: gridItemId(key, "row", rowKey),
      label: rowLabel,
    })),
    columns: columns.map(([columnKey, columnLabel]) => ({
      id: gridItemId(key, "column", columnKey),
      label: columnLabel,
    })),
  };
}

const NO_ANSWER = ["preferisco-non-rispondere", "Preferisco non rispondere"] as const;

const PAID_MODES = ["dipendente", "collaboratore", "piva", "occasionale"] as const;

const activities = [
  ["educazione", "Educazione e formazione"],
  ["assistenza", "Assistenza e cura"],
  ["ascolto", "Ascolto e accompagnamento"],
  ["sportello", "Sportello e orientamento ai servizi"],
  ["mediazione", "Mediazione linguistica e culturale"],
  ["cultura", "Attività culturali, ricreative o sportive"],
  ["accoglienza", "Accoglienza"],
  ["strada", "Attività di strada"],
  ["beni", "Distribuzione di beni"],
  ["spazi", "Gestione di spazi e luoghi di aggregazione"],
  ["eventi", "Organizzazione di iniziative ed eventi"],
  ["progettazione", "Progettazione"],
  ["amministrazione", "Amministrazione e rendicontazione"],
  ["comunicazione", "Comunicazione"],
  ["coordinamento", "Coordinamento di persone o attività"],
  ["manutenzione", "Manutenzione degli spazi"],
] as const;

const workModes = [
  ["dipendente", "Come lavoratore dipendente"],
  ["collaboratore", "Come collaboratore"],
  ["piva", "Come lavoratore autonomo con partita IVA"],
  ["occasionale", "Come lavoratore autonomo occasionale"],
  ["volontario", "Come volontario"],
  ["civile", "In servizio civile"],
  ["tirocinio", "Come tirocinante o stagista"],
] as const;

const organizations = [
  ["cooperativa", "Cooperativa sociale"],
  ["aps", "Associazione di promozione sociale (APS)"],
  ["odv", "Organizzazione di volontariato (ODV)"],
  ["associazione", "Altra associazione"],
  ["fondazione", "Fondazione"],
  ["impresa", "Altra impresa sociale"],
  ["pubblico", "Ente pubblico"],
  ["informale", "Gruppo o realtà informale"],
  ["nonso", "Non lo so"],
] as const;

const zones = [
  ["centro-storico", "Centro storico"],
  ["san-cataldo", "San Cataldo"],
  ["sant-anna", "Sant'Anna"],
  ["sacca", "Sacca"],
  ["crocetta", "Crocetta"],
  ["san-lazzaro", "San Lazzaro"],
  ["modena-nord", "Modena Nord"],
  ["torrazzi", "Torrazzi"],
  ["modena-est", "Modena Est"],
  ["albareto", "Albareto"],
  ["villaggio-giardino", "Villaggio Giardino"],
  ["saliceta-san-giuliano", "Saliceta San Giuliano"],
  ["san-faustino", "San Faustino"],
  ["madonnina", "Madonnina"],
  ["bruciata-fiera", "Bruciata Fiera"],
  ["modena-ovest", "Modena Ovest"],
  ["villaggio-artigiano", "Villaggio Artigiano"],
  ["cucchiari", "Cucchiari"],
  ["buon-pastore", "Buon Pastore"],
  ["araldi-speri", "Araldi Speri"],
  ["la-punta-vaciglio", "La Punta/Vaciglio"],
  ["morane", "Morane"],
  ["terzo-peep", "Terzo PEEP"],
  ["parco-amendola", "Parco Amendola"],
  ["portile-paganine", "Portile-Paganine"],
  ["zona-urbana-sud", "Zona urbana sud"],
  ["san-damaso-san-donnino", "San Damaso-San Donnino"],
  ["collegarola", "Collegarola"],
  ["baggiovara", "Baggiovara"],
  ["cognento", "Cognento"],
  ["marzaglia-nuova", "Marzaglia Nuova"],
  ["marzaglia-vecchia", "Marzaglia Vecchia"],
  ["cittanova", "Cittanova"],
  ["villanova", "Villanova"],
  ["ganaceto", "Ganaceto"],
  ["lesignana", "Lesignana"],
  ["tre-olmi", "Tre Olmi"],
  ["san-pancrazio", "San Pancrazio"],
] as const;

const coworkers = [
  ["retribuiti", "Lavoratori retribuiti"],
  ["volontari", "Volontari"],
  ["civile", "Persone in servizio civile"],
  ["tirocinanti", "Tirocinanti o stagisti"],
  ["enti", "Persone di altri enti o servizi"],
  ["solo", "Lavoro da solo"],
] as const;

const incomeBands = [
  ["nessuno", "Non ricevo un compenso"],
  ["meno-500", "Meno di 500 €"],
  ["500-749", "500-749 €"],
  ["750-999", "750-999 €"],
  ["1000-1249", "1.000-1.249 €"],
  ["1250-1499", "1.250-1.499 €"],
  ["1500-1749", "1.500-1.749 €"],
  ["1750-1999", "1.750-1.999 €"],
  ["2000-2499", "2.000-2.499 €"],
  ["2500-oltre", "2.500 € o più"],
  ["non-stimabile", "Non riesco a stimarlo"],
  ["preferisco-non-rispondere", "Preferisco non rispondere"],
] as const;

const agreement = [
  ["per-niente", "Per niente"],
  ["poco", "Poco"],
  ["abbastanza", "Abbastanza"],
] as const;

const trainingHours = [
  ["in-orario", "Fanno parte del mio orario di lavoro"],
  ["fuori-pagate", "Sono fuori orario, ma vengono pagate o recuperate"],
  ["fuori-non-pagate", "Sono fuori orario e non vengono né pagate né recuperate"],
  ["dipende", "Dipende dal corso"],
  ["non-definito", "Non ho un orario definito"],
] as const;

const motivations = [
  ["interesse", "Mi interessa questo tipo di lavoro"],
  ["persone", "Mi piace lavorare con le persone"],
  ["valori", "È un lavoro in cui ritrovo i miei valori"],
  ["territorio", "Mi interessa quello che succede nel territorio"],
  ["studi", "È legato a quello che ho studiato"],
  ["guadagno", "Ho bisogno di guadagnare"],
  ["opportunita", "Ho trovato un'opportunità di lavoro"],
  ["nessuna-alternativa", "Non ho trovato altre possibilità di lavoro"],
  ["esperienza", "Voglio fare esperienza e imparare"],
  ["rapporti-colleghi", "Per i rapporti che ho con le persone con cui lavoro"],
  ["rapporti-persone", "Per i rapporti che ho con le persone a cui si rivolgono le attività"],
  ["responsabilita", "Mi sento responsabile nei confronti delle persone o delle attività"],
] as const;

const internalConflicts = [
  ["colleghi", "Con i colleghi"],
  ["coordinatori", "Con i coordinatori o responsabili"],
  ["direzione", "Con la direzione dell'ente"],
  ["non-capita", "Non mi capita"],
  NO_ANSWER,
] as const;

const territoryContacts = [
  ["abitanti", "Abitanti"],
  ["commercianti", "Commercianti"],
  ["comitati", "Comitati di quartiere"],
  ["associazioni", "Altre associazioni o cooperative"],
  ["informali", "Gruppi informali"],
  ["scuole", "Scuole"],
  ["servizi", "Servizi sociali e sanitari"],
  ["nessuna", "Nessuna di queste"],
] as const;

const territoryConflicts = [
  ["persone", "Con le persone a cui si rivolgono le attività"],
  ["abitanti", "Con gli abitanti"],
  ["commercianti", "Con i commercianti"],
  ["comitati", "Con i comitati di quartiere"],
  ["realta", "Con altre realtà sociali del territorio"],
  ["non-capita", "Non mi capita"],
  NO_ANSWER,
] as const;

const responsibilities = [
  ["organizzazione", "Organizzazione delle attività"],
  ["rapporti-persone", "Rapporti con le persone a cui si rivolgono le attività"],
  ["imprevisti", "Gestione di problemi e imprevisti"],
  ["spazi", "Gestione degli spazi e dei materiali"],
  ["coordinamento", "Coordinamento di altre persone"],
  ["obiettivi", "Raggiungimento degli obiettivi"],
  ["scadenze", "Rispetto delle scadenze"],
  ["soldi", "Gestione dei soldi a disposizione"],
  ["rapporti-esterni", "Rapporti con persone ed enti esterni"],
  ["nessuna", "Non ho responsabilità specifiche"],
] as const;

const resources = [
  ["soldi", "I soldi a disposizione"],
  ["persone", "Il numero di persone che lavorano alle attività"],
  ["tempo", "Il tempo a disposizione"],
  ["strumenti", "Gli strumenti e i materiali"],
  ["spazi", "Gli spazi"],
  ["nessuna", "Nessuna, le risorse sono sufficienti"],
  ["nonso", "Non lo so"],
] as const;

const PLANNED_HOURS_ALTERNATIVES = [
  ["non-definito", "Non ho un orario definito"],
  ["nonso", "Non lo so"],
] as const;
const ACTUAL_HOURS_ALTERNATIVES = [["non-stimabile", "Non riesco a stimarle"]] as const;

function plannedHours(key: string, context: string, ...modes: string[]) {
  return decimal(
    key,
    `${context}: quante ore dovresti lavorare secondo il contratto o gli accordi?`,
    PLANNED_HOURS_ALTERNATIVES,
    { visibleWhen: includesAny("modalita", ...modes) },
  );
}

function actualHours(key: string, context: string, ...modes: string[]) {
  return decimal(
    key,
    `${context}: quante ore lavori effettivamente in una settimana normale?`,
    ACTUAL_HOURS_ALTERNATIVES,
    { visibleWhen: includesAny("modalita", ...modes) },
  );
}

function incomeField(key: string, label: string, ...modes: string[]) {
  return single(key, label, incomeBands, {
    required: false,
    ordered: true,
    visibleWhen: includesAny("modalita", ...modes),
  });
}

function sectionOne(): Step {
  const continues = isNoneOf("attivita-attuale", "mai");
  return {
    id: stepId("cosa-fai"),
    title: "Che cosa fai e dove lavori",
    endWhen: isOneOf("attivita-attuale", "mai"),
    fields: [
      single(
        "attivita-attuale",
        "Attualmente svolgi attività nel sociale a Modena?",
        [
          ["si", "Sì"],
          ["passato", "No, ma ne ho svolte in passato"],
          ["mai", "No, mai"],
        ],
        { ordered: true },
      ),
      integer("anno-fine", "In quale anno si è conclusa la tua esperienza?", 1960, 2027, {
        visibleWhen: isOneOf("attivita-attuale", "passato"),
      }),
      multiple("cosa-fai", "Che cosa fai nel sociale?", activities, {
        other: "Altro",
        visibleWhen: continues,
      }),
      multiple("modalita", "Come svolgi queste attività?", workModes, {
        other: "Altro",
        visibleWhen: continues,
      }),
      piped(
        "multipleChoice",
        "attivita-volontariato",
        "Quali di queste attività svolgi come volontario?",
        "cosa-fai",
        activities,
        "Altro",
        {
          visibleWhen: allOf(
            includesAny("modalita", "volontario"),
            includesAny("modalita", ...PAID_MODES),
          ),
        },
      ),
      multiple("tipo-realta", "In che tipo di realtà lavori?", organizations, {
        other: "Altro",
        visibleWhen: continues,
      }),
      single(
        "numero-realta",
        "In quante realtà lavori o fai attività contemporaneamente?",
        [
          ["una", "Una"],
          ["due", "Due"],
          ["tre", "Tre"],
          ["quattro-o-piu", "Quattro o più"],
        ],
        { ordered: true, visibleWhen: continues },
      ),
      text("nomi-realta", "Come si chiamano?", 300, { visibleWhen: continues }),
      multiple("zone-lavoro", "In quali zone lavori?", zones, {
        description:
          "Indica i quartieri o le zone di Modena in cui svolgi le tue attività. Se lavori anche fuori città, puoi indicare gli altri comuni.",
        other: "Altra zona o comune (indica quale)",
        visibleWhen: continues,
      }),
      multiple(
        "situazioni-lavoro",
        "Quali di queste situazioni fanno parte del tuo lavoro?",
        [
          ["piu-servizi", "Lavoro su più servizi o progetti contemporaneamente"],
          ["piu-sedi", "Mi sposto tra diverse sedi di lavoro nella stessa giornata"],
          ["nessuna", "Nessuna delle due"],
        ],
        { exclusive: ["nessuna"], visibleWhen: continues },
      ),
    ],
  };
}

function divisionOfWork(
  key: string,
  label: string,
  coworkerKey: string,
  otherGroup: string,
  otherGroupPlural: string,
) {
  return multiple(
    key,
    label,
    [
      ["diverse", "Svolgono attività diverse"],
      ["insieme", "Svolgono alcune attività insieme"],
      ["stesse", "Svolgono le stesse attività anche separatamente"],
      ["aiutano-retribuiti", `${otherGroupPlural} aiutano i lavoratori retribuiti`],
      ["retribuiti-aiutano", `I lavoratori retribuiti aiutano ${otherGroup}`],
      [
        "coprono-retribuiti",
        `${otherGroupPlural} coprono attività o turni quando mancano lavoratori retribuiti`,
      ],
      [
        "retribuiti-coprono",
        `I lavoratori retribuiti coprono attività quando mancano ${otherGroup}`,
      ],
      ["nonso", "Non lo so"],
    ],
    {
      other: "Altro",
      exclusive: ["nonso"],
      visibleWhen: includesAll("con-chi", "retribuiti", coworkerKey),
    },
  );
}

function sectionTwo(): Step {
  return {
    id: stepId("con-chi"),
    title: "Con chi lavori",
    description:
      "Se lavori in più realtà o servizi, per le prossime domande pensa al contesto di lavoro a cui dedichi più tempo a Modena.",
    fields: [
      piped(
        "singleChoice",
        "realta-principale",
        "In che tipo di realtà lavori?",
        "tipo-realta",
        organizations,
        "Altro",
        { visibleWhen: selectedAtLeast("tipo-realta", 2) },
      ),
      piped(
        "singleChoice",
        "modalita-principale",
        "Qual è il tuo ruolo?",
        "modalita",
        workModes,
        "Altro",
        { visibleWhen: selectedAtLeast("modalita", 2) },
      ),
      piped(
        "multipleChoice",
        "zone-principali",
        "In quali zone lavori?",
        "zone-lavoro",
        zones,
        "Altra zona o comune",
        { visibleWhen: selectedAtLeast("zone-lavoro", 2) },
      ),
      multiple("con-chi", "Chi fa parte del tuo gruppo di lavoro?", coworkers, {
        description: "Considera anche il tuo ruolo.",
        other: "Altro",
        exclusive: ["solo"],
      }),
      divisionOfWork(
        "divisione-volontari",
        "Come si dividono il lavoro le persone retribuite e i volontari?",
        "volontari",
        "volontari",
        "I volontari",
      ),
      divisionOfWork(
        "divisione-civile",
        "Come si dividono il lavoro le persone retribuite e le persone in servizio civile?",
        "civile",
        "persone in servizio civile",
        "Le persone in servizio civile",
      ),
      grid(
        "bisogni-lavoro",
        "Quanto spesso, per riuscire a svolgere il tuo lavoro, hai bisogno di:",
        [
          ["fiducia", "Costruire e mantenere rapporti di fiducia con le persone"],
          ["adattare", "Adattare le attività alle esigenze delle persone"],
          ["tensione", "Gestire situazioni di tensione"],
          ["emozioni", "Gestire le tue emozioni"],
        ],
        [
          ["mai", "Mai"],
          ["a-volte", "A volte"],
          ["spesso", "Spesso"],
          ["quasi-sempre", "Quasi sempre"],
        ],
      ),
    ],
  };
}

function sectionThree(): Step {
  return {
    id: stepId("condizioni"),
    title: "In quali condizioni lavori",
    description:
      "Per le prossime domande considera tutte le tue attività nel sociale a Modena, comprese quelle fuori città se fanno parte dello stesso lavoro.",
    fields: [
      multiple(
        "contratto-dipendente",
        "Che tipo di contratto hai?",
        [
          ["indeterminato", "Tempo indeterminato"],
          ["determinato", "Tempo determinato"],
          ["nonso", "Non lo so"],
        ],
        {
          description: "Per il lavoro dipendente.",
          other: "Altro",
          visibleWhen: includesAny("modalita", "dipendente"),
        },
      ),
      text(
        "ccnl",
        "Quale CCNL (contratto collettivo nazionale di lavoro) ti viene applicato?",
        200,
        { visibleWhen: includesAny("modalita", "dipendente") },
      ),
      text("livello", "Qual è il tuo livello di inquadramento?", 100, {
        visibleWhen: includesAny("modalita", "dipendente"),
      }),
      multiple(
        "contratto-autonomo",
        "Che tipo di contratto hai?",
        [
          ["continuativo", "Incarico continuativo senza scadenza"],
          ["scadenza", "Incarico con una scadenza"],
          ["occasionali", "Incarichi occasionali"],
          ["nonso", "Non lo so"],
        ],
        {
          description: "Per le collaborazioni e il lavoro autonomo.",
          other: "Altro",
          visibleWhen: includesAny("modalita", "collaboratore", "piva", "occasionale"),
        },
      ),
      information(
        "ore",
        "In una settimana normale, quante ore dedichi al sociale?",
        "Considera anche il tempo che dedichi a preparare le attività, fare riunioni, seguire corsi di formazione, rispondere a messaggi e telefonate e spostarti tra le sedi di lavoro. Vanno bene stime approssimative; non contare le stesse ore in più categorie.",
      ),
      plannedHours("ore-retribuite-previste", "Lavoro retribuito", ...PAID_MODES),
      actualHours("ore-retribuite-effettive", "Lavoro retribuito", ...PAID_MODES),
      actualHours("ore-volontariato", "Volontariato", "volontario"),
      plannedHours("ore-civile-previste", "Servizio civile", "civile"),
      actualHours("ore-civile-effettive", "Servizio civile", "civile"),
      plannedHours("ore-tirocinio-previste", "Tirocinio o stage", "tirocinio"),
      actualHours("ore-tirocinio-effettive", "Tirocinio o stage", "tirocinio"),
      multiple(
        "ore-in-piu",
        "Quando lavori oltre le ore previste, cosa succede?",
        [
          ["pagate", "Le ore in più mi vengono pagate"],
          ["recupero", "Recupero le ore in più"],
          ["in-parte", "Mi viene riconosciuta solo una parte delle ore"],
          ["nessun-riconoscimento", "Le ore in più non mi vengono né pagate né fatte recuperare"],
          ["non-capita", "Non mi capita"],
          ["non-definito", "Non ho un orario definito"],
          ["non-saprei", "Non saprei dirlo"],
        ],
        { visibleWhen: includesAny("modalita", ...PAID_MODES, "civile", "tirocinio") },
      ),
      decimal(
        "ore-non-pagate",
        "In una settimana normale, quante ore lavori in più senza che ti vengano pagate o fatte recuperare?",
        [],
        {
          description:
            "Un numero approssimativo. Non includere le ore di volontariato che hai già indicato.",
          required: false,
          visibleWhen: includesAny("ore-in-piu", "in-parte", "nessun-riconoscimento"),
        },
      ),
      multiple(
        "reperibilita",
        "Ti capita di essere raggiungibile per lavoro anche fuori orario?",
        [
          ["richiesto", "Sì, mi viene richiesto"],
          ["volontaria", "Mi rendo disponibile anche se non mi viene richiesto"],
          ["no", "No"],
        ],
        { exclusive: ["no"] },
      ),
      single(
        "reperibilita-pagata",
        "Questa disponibilità ti viene pagata o fatta recuperare?",
        [
          ["si", "Sì"],
          ["in-parte", "Solo in parte"],
          ["no", "No"],
        ],
        {
          ordered: true,
          visibleWhen: allOf(
            includesAny("modalita", ...PAID_MODES),
            includesAny("reperibilita", "richiesto", "volontaria"),
          ),
        },
      ),
      incomeField(
        "compenso-netto",
        "Quanto guadagni al mese, al netto, con stipendi e compensi nel sociale?",
        "dipendente",
        "collaboratore",
      ),
      incomeField(
        "compenso-lordo",
        "Quanto guadagni al mese, al lordo, con il lavoro autonomo nel sociale?",
        "piva",
        "occasionale",
      ),
      incomeField(
        "assegno-civile",
        "A quanto ammonta l'assegno mensile del servizio civile?",
        "civile",
      ),
      incomeField(
        "indennita-tirocinio",
        "A quanto ammonta l'indennità mensile di tirocinio?",
        "tirocinio",
      ),
      single(
        "pagato-abbastanza",
        "Pensi di essere pagato abbastanza per il lavoro che fai?",
        [...agreement, ["del-tutto", "Del tutto"]],
        {
          ordered: true,
          visibleWhen: includesAny("modalita", ...PAID_MODES, "civile", "tirocinio"),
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
        { visibleWhen: includesAny("modalita", "volontario") },
      ),
      single(
        "altre-mansioni",
        "Ti capita di svolgere attività che non rientrano nelle mansioni previste dal tuo ruolo?",
        [
          ["mai", "Mai"],
          ["a-volte", "A volte"],
          ["spesso", "Spesso"],
          ["non-definite", "Le mie mansioni non sono definite"],
          ["nonso", "Non lo so"],
        ],
        { ordered: true },
      ),
      text("altre-mansioni-quali", "Quali?", 300, {
        visibleWhen: isOneOf("altre-mansioni", "a-volte", "spesso"),
      }),
      multiple(
        "riconoscimento",
        "Al di là dello stipendio o del compenso, ci sono aspetti del tuo lavoro che senti poco riconosciuti?",
        [
          ["competenze", "Le mie competenze"],
          ["mansioni", "Le mansioni che svolgo"],
          ["responsabilita", "Le responsabilità che mi assumo"],
          ["esperienza", "L'esperienza che ho maturato"],
          ["rapporti", "Il lavoro che faccio per costruire e mantenere rapporti con le persone"],
          ["riconosciuto", "Mi sento riconosciuto per il lavoro che faccio"],
        ],
        { other: "Altro", exclusive: ["riconosciuto"] },
      ),
      multiple(
        "continuita",
        "Da cosa dipende la possibilità di continuare il lavoro che fai?",
        [
          ["stabile", "Il mio lavoro è stabile, indipendentemente dai singoli progetti"],
          ["progetti", "Passo da un progetto all'altro"],
          ["rinnovo-contratto", "Dipende dal rinnovo del mio contratto o incarico"],
          ["rinnovo-progetto", "Dipende dal rinnovo di un progetto o finanziamento"],
          ["disponibilita", "Dipende dalla mia disponibilità personale"],
          ["occasionali", "Svolgo attività occasionali"],
          ["nonso", "Non lo so"],
        ],
        { other: "Altro" },
      ),
      single(
        "diritti",
        "Se hai un dubbio sui tuoi diritti sul lavoro, sai a chi rivolgerti?",
        [
          ["si", "Sì"],
          ["non-sempre", "Non sempre"],
          ["no", "No"],
        ],
        { ordered: true },
      ),
      information(
        "torna-principale",
        "Da questo punto torna a pensare al contesto di lavoro a cui dedichi più tempo a Modena.",
      ),
      single(
        "spazi-adatti",
        "Gli spazi in cui lavori sono adatti alle attività che svolgi?",
        [...agreement, ["del-tutto", "Del tutto"], ["non-applicabile", "Non applicabile"]],
        { ordered: true },
      ),
      single(
        "sicurezza",
        "Quanto sono adeguate le misure di tutela della tua salute e sicurezza sul lavoro?",
        [...agreement, ["del-tutto", "Del tutto"], ["nonso", "Non lo so"]],
        { ordered: true },
      ),
      multiple(
        "rischi",
        "Quali di queste situazioni ti capita di affrontare durante il lavoro?",
        [
          ["salute-fisica", "Rischi per la mia salute fisica"],
          ["stress", "Situazioni di forte stress emotivo"],
          ["minacce", "Minacce o aggressioni verbali"],
          ["aggressioni", "Aggressioni fisiche"],
          ["senza-supporto", "Situazioni pericolose senza il supporto necessario"],
          ["nessuna", "Nessuna di queste"],
          NO_ANSWER,
        ],
        { other: "Altro", exclusive: ["nessuna", NO_ANSWER[0]] },
      ),
    ],
  };
}

function sectionFour(): Step {
  return {
    id: stepId("organizzazione"),
    title: "Come è organizzato il tuo lavoro",
    fields: [
      multiple(
        "chi-organizza",
        "Chi organizza il tuo lavoro di tutti i giorni?",
        [
          ["io", "Io"],
          ["colleghi", "I colleghi o l'équipe"],
          ["coordinatore", "Un coordinatore o responsabile"],
          ["direzione", "La direzione dell'ente"],
          ["esterni", "Persone o enti esterni"],
        ],
        { other: "Altro" },
      ),
      single("procedure", "Ci sono procedure o indicazioni da seguire quando lavori?", [
        ["si", "Sì"],
        ["alcune", "Solo per alcune attività"],
        ["no", "No"],
        ["nonso", "Non lo so"],
      ]),
      multiple(
        "imprevisti",
        "Quando c'è un imprevisto e devi cambiare il modo in cui stai lavorando, cosa fai?",
        [
          ["decido-solo", "Posso decidere da solo come procedere"],
          ["colleghi", "Decido insieme ai colleghi"],
          ["confronto", "Mi confronto con un responsabile"],
          ["autorizzazione", "Devo chiedere l'autorizzazione a un responsabile"],
          ["procedure", "Seguo delle procedure già stabilite"],
          ["non-posso", "Non posso intervenire direttamente"],
          ["dipende", "Dipende dalla situazione"],
        ],
      ),
      multiple("responsabilita", "Di cosa sei responsabile nel tuo lavoro?", responsibilities, {
        other: "Altro",
        exclusive: ["nessuna"],
      }),
      multiple(
        "responsabilita-come",
        "Come hai assunto queste responsabilità?",
        [
          ["ruolo", "Facevano già parte del mio ruolo"],
          ["assegnate", "Mi sono state assegnate nel tempo"],
          ["divise", "Ce le siamo divise tra colleghi"],
          ["iniziativa", "Le ho assunte di mia iniziativa"],
          ["nessun-altro", "Le ho assunte perché non c'era nessun altro a occuparsene"],
        ],
        {
          visibleWhen: includesAny("responsabilita", ...keysExcept(responsibilities, "nessuna")),
        },
      ),
      grid(
        "decisioni",
        "Che ruolo hai nelle decisioni su:",
        [
          ["compiti", "La distribuzione dei compiti"],
          ["attivita", "Le attività da svolgere"],
          ["obiettivi", "Gli obiettivi del servizio o del progetto"],
          ["soldi", "Come vengono utilizzati i soldi a disposizione"],
        ],
        [
          ["non-coinvolto", "Non vengo coinvolto"],
          ["informato", "Vengo informato"],
          ["parere", "Mi viene chiesto un parere"],
          ["insieme", "Decido insieme ad altri"],
          ["direttamente", "Decido direttamente"],
          ["non-applicabile", "Non applicabile"],
        ],
      ),
      grid(
        "allineamento",
        "Quanto sono in linea tra loro:",
        [
          [
            "obiettivi-richieste",
            "Gli obiettivi del progetto o servizio e quello che ti viene chiesto di fare",
          ],
          ["richieste-desideri", "Quello che ti viene chiesto di fare e quello che vorresti fare"],
          [
            "obiettivi-bisogni",
            "Gli obiettivi del progetto o servizio e i bisogni delle persone che incontri nel tuo lavoro",
          ],
        ],
        [
          ...agreement,
          ["molto", "Molto"],
          ["nonso", "Non lo so"],
          ["non-applicabile", "Non applicabile"],
        ],
      ),
      multiple(
        "controllo",
        "Come viene controllato o verificato il tuo lavoro?",
        [
          ["orari", "Controllo degli orari e delle presenze"],
          ["presenza", "Presenza di coordinatori o responsabili durante le attività"],
          ["registri", "Compilazione di registri o relazioni"],
          ["obiettivi", "Verifica degli obiettivi raggiunti"],
          ["valutazione", "Valutazione individuale del lavoro"],
          ["riunioni", "Riunioni di verifica con i colleghi"],
          ["rendicontazione", "Rendicontazione verso altri enti o finanziatori"],
          ["nessuna", "Non ci sono particolari forme di controllo o verifica"],
        ],
        { other: "Altro", exclusive: ["nessuna"] },
      ),
      single(
        "supervisione",
        "Nel tuo lavoro sono previsti incontri di supervisione?",
        [
          ["regolarmente", "Sì, regolarmente"],
          ["ogni-tanto", "Sì, ogni tanto"],
          ["no", "No"],
          ["nonso", "Non lo so"],
        ],
        {
          description:
            "Intendiamo incontri con una figura dedicata al supporto e al confronto sulle difficoltà che si incontrano nel lavoro.",
          ordered: true,
        },
      ),
      multiple(
        "formazione",
        "Nel tuo lavoro sono previsti corsi o attività di formazione?",
        [
          ["obbligatori", "Sì, obbligatori"],
          ["facoltativi", "Sì, facoltativi"],
          ["per-conto-mio", "No, ma seguo percorsi di formazione per conto mio"],
          ["no", "No"],
          ["nonso", "Non lo so"],
        ],
        { exclusive: ["per-conto-mio", "no", "nonso"] },
      ),
      single(
        "ore-formazione-obbligatoria",
        "Come vengono considerate le ore che dedichi alla formazione obbligatoria?",
        trainingHours,
        { visibleWhen: includesAny("formazione", "obbligatori") },
      ),
      single(
        "ore-formazione-facoltativa",
        "Come vengono considerate le ore che dedichi alla formazione facoltativa?",
        trainingHours,
        { visibleWhen: includesAny("formazione", "facoltativi") },
      ),
      multiple(
        "tipo-attivita",
        "Su che tipo di attività lavori?",
        [
          ["continuative", "Servizi o attività continuative"],
          ["scadenza", "Progetti con una scadenza"],
          ["occasionali", "Attività occasionali"],
          ["nonso", "Non lo so"],
        ],
        { exclusive: ["nonso"] },
      ),
      multiple(
        "informazioni-progetti",
        "Quali di queste informazioni conosci sui servizi o progetti in cui lavori?",
        [
          ["obiettivi", "Gli obiettivi"],
          ["durata", "La durata e le scadenze"],
          ["finanziatori", "Chi finanzia le attività"],
          ["bandi", "I bandi attraverso cui vengono finanziate"],
          ["budget", "Quanti soldi ci sono a disposizione"],
          ["uso-soldi", "Come vengono utilizzati i soldi"],
          ["nessuna", "Nessuna di queste"],
        ],
        { exclusive: ["nessuna"] },
      ),
      multiple(
        "fine-progetto",
        "Quando un progetto sta per finire, cosa succede al tuo lavoro?",
        [
          ["aumenta", "Aumenta il lavoro da fare"],
          ["cambiano", "Cambiano le mie attività o mansioni"],
          ["diminuiscono", "Diminuiscono le ore di lavoro"],
          ["spostato", "Vengo spostato su altri progetti"],
          ["si-discute", "Si discute di come proseguire le attività"],
          ["non-so", "Non so cosa succederà al mio lavoro"],
          ["non-cambia", "Non cambia molto"],
          ["non-capitato", "Non mi è ancora capitato"],
        ],
        {
          other: "Altro",
          exclusive: ["non-capitato"],
          visibleWhen: includesAny("tipo-attivita", "scadenza"),
        },
      ),
      multiple(
        "risorse",
        "Quali di queste risorse ti capita che non siano sufficienti per il lavoro che fai?",
        resources,
        { exclusive: ["nessuna", "nonso"] },
      ),
      multiple(
        "risorse-conseguenze",
        "Quando le risorse non bastano, cosa succede?",
        [
          ["modificano", "Si modificano le attività previste"],
          ["ridotte", "Alcune attività vengono ridotte o sospese"],
          ["altri-compiti", "Mi faccio carico di altri compiti o responsabilità"],
          ["piu-tempo", "Dedico più tempo al lavoro"],
          ["altri-lavoratori", "Vengono coinvolti altri lavoratori"],
          ["altri-volontari", "Vengono coinvolti altri volontari"],
          ["tasca-mia", "Sostengo delle spese di tasca mia"],
          ["inadeguati", "Si lavora con strumenti o materiali inadeguati"],
          ["senza-risposta", "Alcune richieste delle persone rimangono senza risposta"],
        ],
        {
          other: "Altro",
          visibleWhen: includesAny("risorse", "soldi", "persone", "tempo", "strumenti", "spazi"),
        },
      ),
    ],
  };
}

function motivationField(key: string, label: string, settings: ChoiceSettings = {}) {
  return multiple(key, label, motivations, {
    description:
      "Considera la tua esperienza complessiva nel sociale. Puoi scegliere fino a tre risposte.",
    other: "Altro",
    maxSelections: 3,
    ...settings,
  });
}

function sectionFive(): Step {
  return {
    id: stepId("come-vivi"),
    title: "Come vivi il tuo lavoro",
    fields: [
      motivationField(
        "motivi-inizio",
        "Perché hai iniziato a lavorare o fare attività nel sociale?",
      ),
      motivationField("motivi-continui", "E perché continui a farlo?", {
        visibleWhen: isOneOf("attivita-attuale", "si"),
      }),
      motivationField("motivi-continuato", "E perché hai continuato a farlo?", {
        visibleWhen: isOneOf("attivita-attuale", "passato"),
      }),
      single(
        "aspettative",
        "Com'è stata la tua esperienza rispetto a quello che ti aspettavi quando hai iniziato?",
        [
          ["migliore", "Migliore di quanto mi aspettassi"],
          ["come-atteso", "Come me l'aspettavo"],
          ["peggiore", "Peggiore di quanto mi aspettassi"],
          ["diversa", "Diversa, sia in positivo sia in negativo"],
          ["nessuna", "Non avevo aspettative particolari"],
        ],
      ),
      information(
        "torna-principale-2",
        "Per le prossime domande pensa di nuovo al contesto di lavoro a cui dedichi più tempo.",
      ),
      grid(
        "soddisfazione",
        "Quanto sei soddisfatto di:",
        [
          ["lavoro", "Il lavoro che fai"],
          ["organizzazione", "Come è organizzato"],
          ["riconoscimento", "Il riconoscimento che ricevi dalle altre persone"],
          ["utilita", "L'utilità sociale di quello che fai"],
        ],
        [...agreement, ["molto", "Molto"], ["non-applicabile", "Non applicabile"]],
      ),
      single(
        "coinvolgimento",
        "Quanto ti coinvolge emotivamente il lavoro che fai?",
        [...agreement, ["molto", "Molto"]],
        { ordered: true },
      ),
      single(
        "riunioni",
        "Quanto spesso fate riunioni di équipe o altri incontri di confronto tra colleghi?",
        [
          ["settimanale", "Una o più volte alla settimana"],
          ["due-tre-mese", "Due o tre volte al mese"],
          ["mensile", "Una volta al mese"],
          ["meno-mensile", "Meno di una volta al mese"],
          ["al-bisogno", "Quando ce n'è bisogno, senza una frequenza fissa"],
          ["mai", "Mai"],
        ],
        { ordered: true },
      ),
      multiple(
        "problemi",
        "Quando hai un problema legato al lavoro, cosa puoi fare?",
        [
          ["aiuto", "Chiedere aiuto ai colleghi"],
          ["difficolta", "Confrontarmi con loro sulle difficoltà che incontro durante le attività"],
          ["emozioni", "Condividere con loro le difficoltà emotive legate al lavoro"],
          ["condizioni", "Parlare con loro delle mie condizioni di lavoro"],
          ["non-riesco", "Non riesco a confrontarmi con i colleghi"],
          ["solo", "Lavoro prevalentemente da solo"],
        ],
        { other: "Altro", exclusive: ["non-riesco"] },
      ),
      multiple(
        "conflitti-interni",
        "Con chi ti capita di avere tensioni o conflitti sul lavoro?",
        internalConflicts,
        { other: "Altro", exclusive: ["non-capita", NO_ANSWER[0]] },
      ),
      multiple(
        "conflitti-interni-temi",
        "Su quali questioni?",
        [
          ["compiti", "Distribuzione dei compiti e delle responsabilità"],
          ["orari", "Orari e carichi di lavoro"],
          ["condizioni", "Condizioni contrattuali ed economiche"],
          ["modalita", "Come vengono svolte le attività"],
          ["obiettivi", "Obiettivi e scelte dell'ente"],
          ["personali", "Rapporti personali"],
        ],
        {
          other: "Altro",
          visibleWhen: includesAny(
            "conflitti-interni",
            ...keysExcept(internalConflicts, "non-capita", NO_ANSWER[0]),
          ),
        },
      ),
    ],
  };
}

function sectionSix(): Step {
  return {
    id: stepId("territorio"),
    title: "Il tuo lavoro e il territorio",
    fields: [
      multiple(
        "rapporti-territorio",
        "Con quali persone o realtà del territorio hai rapporti attraverso il tuo lavoro?",
        territoryContacts,
        { other: "Altro", exclusive: ["nessuna"] },
      ),
      multiple(
        "rapporti-occasioni",
        "In quali occasioni?",
        [
          ["attivita", "Per organizzare o svolgere attività insieme"],
          ["accompagnare", "Per accompagnare le persone verso altri servizi"],
          ["condividere", "Per condividere spazi o risorse"],
          ["problemi", "Per confrontarsi sui problemi del territorio"],
          ["conflitti", "Per affrontare problemi o conflitti"],
          ["informali", "Attraverso incontri e contatti informali"],
        ],
        {
          other: "Altro",
          visibleWhen: includesAny(
            "rapporti-territorio",
            ...keysExcept(territoryContacts, "nessuna"),
          ),
        },
      ),
      multiple(
        "rapporti-fuori-lavoro",
        "Al di fuori del lavoro, che rapporti hai con le zone in cui lavori?",
        [
          ["frequento", "Frequento gli spazi e i luoghi del quartiere"],
          ["personali", "Ho rapporti personali con chi ci abita"],
          ["iniziative", "Partecipo a iniziative e attività"],
          ["incontri", "Partecipo a incontri e discussioni sui problemi del territorio"],
          ["collaboro", "Collaboro con altre realtà del territorio"],
          ["nessuno", "Non ho rapporti al di fuori del lavoro"],
        ],
        { other: "Altro", exclusive: ["nessuno"] },
      ),
      single(
        "richieste-extra",
        "Ti capita di ricevere richieste che non rientrano nelle attività previste dal servizio o dal progetto?",
        [
          ["mai", "Mai"],
          ["a-volte", "A volte"],
          ["spesso", "Spesso"],
          [
            "nessun-rapporto",
            "Non ho rapporti diretti con le persone a cui si rivolgono le attività",
          ],
        ],
        { ordered: true },
      ),
      multiple(
        "richieste-come",
        "Come vengono affrontate queste richieste?",
        [
          ["attivita-esistenti", "Si cerca di rispondere attraverso le attività già esistenti"],
          ["modificano", "Si modificano le attività previste"],
          ["personalmente", "Me ne occupo personalmente, anche al di fuori delle mie mansioni"],
          ["insieme", "Si cerca una soluzione insieme alle persone interessate"],
          ["indirizzano", "Si indirizzano le persone verso altri servizi o realtà"],
          ["istituzioni", "Si portano le richieste all'attenzione delle istituzioni"],
          ["senza-risposta", "Le richieste rimangono senza risposta"],
        ],
        { other: "Altro", visibleWhen: isOneOf("richieste-extra", "a-volte", "spesso") },
      ),
      multiple(
        "richieste-chi-decide",
        "Chi decide se e come rispondere?",
        [
          ["io", "Io"],
          ["equipe", "L'équipe o il gruppo di lavoro"],
          ["coordinatori", "I coordinatori o responsabili"],
          ["direzione", "La direzione dell'ente"],
          ["istituzioni", "Le istituzioni coinvolte"],
          ["dipende", "Dipende dalla richiesta"],
          ["nonso", "Non lo so"],
        ],
        { exclusive: ["nonso"], visibleWhen: isOneOf("richieste-extra", "a-volte", "spesso") },
      ),
      multiple(
        "conflitti-territorio",
        "Con chi ti capita di incontrare tensioni o conflitti legati al tuo lavoro?",
        territoryConflicts,
        { other: "Altro", exclusive: ["non-capita", NO_ANSWER[0]] },
      ),
      multiple(
        "conflitti-territorio-temi",
        "Su quali questioni?",
        [
          ["accesso", "Accesso ai servizi o alle attività"],
          ["regole", "Regole e modalità di svolgimento delle attività"],
          ["richieste", "Richieste a cui non si riesce a rispondere"],
          ["spazi", "Utilizzo degli spazi"],
          ["presenza-attivita", "Presenza delle attività nel territorio"],
          ["presenza-persone", "Presenza delle persone che frequentano le attività"],
          ["risorse", "Distribuzione delle risorse"],
          ["convivenza", "Problemi di convivenza"],
          ["personali", "Rapporti personali"],
        ],
        {
          other: "Altro",
          visibleWhen: includesAny(
            "conflitti-territorio",
            ...keysExcept(territoryConflicts, "non-capita", NO_ANSWER[0]),
          ),
        },
      ),
      multiple(
        "istituzioni",
        "Che rapporti hai con le istituzioni pubbliche attraverso il tuo lavoro?",
        [
          ["riunioni", "Partecipo a riunioni e momenti di confronto"],
          ["progettazione", "Collaboro alla progettazione delle attività"],
          ["attivita", "Coordino o svolgo attività insieme ai servizi pubblici"],
          ["finanziamenti", "Mi occupo di finanziamenti o rendicontazione"],
          ["segnalo", "Segnalo problemi o richieste delle persone"],
          ["conosco", "Non ho rapporti diretti, ma conosco quelli della realtà in cui lavoro"],
          [
            "non-conosco",
            "Non ho rapporti diretti e non conosco quelli della realtà in cui lavoro",
          ],
        ],
        { other: "Altro", exclusive: ["conosco", "non-conosco"] },
      ),
      single(
        "disaccordo-istituzioni",
        "Ti è capitato che la realtà in cui lavori e le istituzioni non fossero d'accordo sugli obiettivi delle attività?",
        [
          ["si", "Sì"],
          ["no", "No"],
          ["nonso", "Non lo so"],
        ],
      ),
    ],
  };
}

function sectionSeven(): Step {
  return {
    id: stepId("su-di-te"),
    title: "Qualcosa su di te",
    fields: [
      single(
        "eta",
        "Quanti anni hai?",
        [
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
        [
          ["donna", "Donna"],
          ["uomo", "Uomo"],
          ["non-binario", "Non binario"],
          ["preferisco-non-rispondere", "Preferisco non rispondere"],
        ],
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
        { ordered: true, other: "Altro" },
      ),
      text(
        "altre-qualifiche",
        "Hai altre qualifiche o hai seguito corsi di formazione utili al tuo lavoro?",
        300,
      ),
      single("residenza", "Dove abiti?", [
        ["modena", "A Modena"],
        ["fuori", "Fuori Modena"],
        NO_ANSWER,
      ]),
      single("zona-residenza", "In quale zona di Modena abiti?", zones, {
        required: false,
        visibleWhen: isOneOf("residenza", "modena"),
      }),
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
        {
          description: "Considera anche le esperienze precedenti, a Modena e altrove.",
          ordered: true,
        },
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
        {
          description:
            "Se lavori in più realtà, puoi raccontarci anche le differenze tra le tue esperienze. Se hai smesso di lavorare nel sociale, puoi raccontarci perché. Non inserire nomi o informazioni che rendano riconoscibili altre persone.",
        },
      ),
    ],
  };
}

const baseCopy = {
  progressLabel: "Avanzamento",
  backLabel: "Indietro",
  nextLabel: "Avanti",
  submitLabel: "Invia",
  requiredFieldsMessage: "Compila i campi obbligatori.",
  resumeMessage: "Riprendi dove avevi interrotto.",
  alreadySubmittedTitle: "Grazie",
  alreadySubmittedMessage: "Hai già compilato questo questionario. Grazie per il tuo contributo.",
  closedTitle: "Questionario chiuso",
  closedMessage: "Questo questionario non accetta più risposte.",
  resultsTitle: "Risultati",
  resultsEmptyMessage: "Non ci sono ancora risultati da mostrare.",
  privacyUrl: "/privacy-policy",
};

export function buildLavoroSocialeDefinition() {
  return {
    version: 1,
    copy: {
      ...baseCopy,
      introduction: [
        "Lavori, fai volontariato o hai svolto attività nel sociale a Modena?",
        "Come redazione di Middleware.media stiamo portando avanti un'inchiesta sul lavoro sociale in città. Vogliamo capire come si lavora, in quali condizioni, come sono organizzate le attività e quali rapporti si costruiscono con il territorio.",
        "Ci interessa conoscere la tua esperienza, qualsiasi sia il tuo ruolo o la realtà in cui lavori.",
        "Se non lavori più nel sociale a Modena, pensa al periodo della tua ultima esperienza in città.",
      ].join("\n\n"),
      privacyNotice:
        "Non ti chiediamo nome né recapiti. Usiamo le risposte solo per questa inchiesta e ne pubblichiamo solo dati aggregati.",
      successTitle: "Grazie",
      successMessage:
        "Grazie per aver condiviso la tua esperienza. Se vuoi, puoi lasciarci un recapito per discutere insieme quello che emergerà dall'inchiesta: lo raccogliamo separatamente e non è collegato alle tue risposte.",
      completionCtaLabel: "Rimaniamo in contatto",
      completionCtaHref: `/questionari/${LAVORO_SOCIALE_CONTACT_SLUG}`,
    },
    steps: [
      sectionOne(),
      sectionTwo(),
      sectionThree(),
      sectionFour(),
      sectionFive(),
      sectionSix(),
      sectionSeven(),
      closingSection(),
    ],
  };
}

export function buildLavoroSocialeContactDefinition() {
  return {
    version: 1,
    copy: {
      ...baseCopy,
      introduction:
        "Con questo questionario vogliamo aprire un confronto con chi lavora nel sociale a Modena. Vorremmo approfondire le esperienze raccolte e discutere insieme quello che emergerà dall'inchiesta.",
      privacyNotice:
        "Usiamo il tuo recapito solo per ricontattarti nell'ambito di questa inchiesta. Non è collegato alle risposte del questionario.",
      successTitle: "Grazie",
      successMessage: "Grazie per aver condiviso la tua esperienza.",
      completionCtaLabel: "Torna alla rivista",
      completionCtaHref: "/",
    },
    steps: [
      {
        id: stepId("contatti"),
        title: "Rimaniamo in contatto",
        fields: [
          single(
            "ricontatto",
            "Vuoi che ti ricontattiamo?",
            [
              ["si", "Sì"],
              ["no", "No"],
            ],
            { required: false },
          ),
          single(
            "canale",
            "Come preferisci essere ricontattato?",
            [
              ["telefono", "Tramite telefono"],
              ["email", "Tramite e-mail"],
            ],
            { visibleWhen: isOneOf("ricontatto", "si") },
          ),
          {
            ...baseField("telefono", "phone", "Numero di telefono", {
              visibleWhen: isOneOf("canale", "telefono"),
            }),
          },
          {
            ...baseField("email", "email", "Indirizzo e-mail", {
              visibleWhen: isOneOf("canale", "email"),
            }),
          },
          information(
            "uso-recapito",
            "Il tuo recapito sarà utilizzato soltanto per ricontattarti nell'ambito di questa inchiesta.",
          ),
        ],
      },
    ],
  };
}

export const lavoroSocialeQuestionnaires = [
  {
    id: stableId("questionnaire:main"),
    title: "Il lavoro sociale a Modena",
    slug: LAVORO_SOCIALE_SLUG,
    definition: buildLavoroSocialeDefinition(),
  },
  {
    id: stableId("questionnaire:contact"),
    title: "Il lavoro sociale a Modena: rimaniamo in contatto",
    slug: LAVORO_SOCIALE_CONTACT_SLUG,
    definition: buildLavoroSocialeContactDefinition(),
  },
];

function sqlLiteral(value: string) {
  return `'${value.replaceAll("'", "''")}'`;
}

export function createLavoroSocialeSql() {
  const inserts = lavoroSocialeQuestionnaires.map(
    ({ id, title, slug, definition }) =>
      `INSERT INTO questionnaires (id, title, slug, definition, status, "createdAt", "updatedAt") VALUES (${sqlLiteral(id)}, ${sqlLiteral(title)}, ${sqlLiteral(slug)}, ${sqlLiteral(JSON.stringify(definition))}::jsonb, 'DRAFT', NOW(), NOW()) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, definition = EXCLUDED.definition, "updatedAt" = NOW() WHERE questionnaires.status = 'DRAFT' AND questionnaires."firstResponseAt" IS NULL;`,
  );
  return ["BEGIN;", ...inserts, "COMMIT;", ""].join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.stdout.write(createLavoroSocialeSql());
}
