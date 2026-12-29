import { pathToFileURL } from "node:url";

type TextNode = { type: "text"; text: string };
type ParagraphNode = { type: "paragraph"; content: TextNode[] };
type HeadingNode = { type: "heading"; attrs: { level: 2 }; content: TextNode[] };
type BulletListNode = {
  type: "bulletList";
  content: { type: "listItem"; content: ParagraphNode[] }[];
};
type BlockNode = ParagraphNode | HeadingNode | BulletListNode;

const text = (value: string): TextNode => ({ type: "text", text: value });
const paragraph = (value: string): ParagraphNode => ({
  type: "paragraph",
  content: [text(value)],
});
const heading = (value: string): HeadingNode => ({
  type: "heading",
  attrs: { level: 2 },
  content: [text(value)],
});
const bullets = (...items: string[]): BulletListNode => ({
  type: "bulletList",
  content: items.map((item) => ({ type: "listItem", content: [paragraph(item)] })),
});

const PRIVACY_EMAIL = "middlewaremodena@gmail.com";

export const PRIVACY_POLICY_SLUG = "privacy-policy";

export const PRIVACY_POLICY_EXCERPT =
  "Quali dati raccogliamo quando visiti Middleware o rispondi a un questionario, perché lo facciamo, per quanto tempo li teniamo e come puoi farli cancellare.";

export const privacyPolicyBlocks: BlockNode[] = [
  paragraph("Ultimo aggiornamento: 29 dicembre 2026."),
  paragraph(
    "Questa pagina spiega quali dati personali trattiamo su middleware.media, perché lo facciamo e quali sono i tuoi diritti. È scritta ai sensi degli articoli 12, 13 e 14 del Regolamento (UE) 2016/679 (GDPR).",
  ),
  heading("Chi tratta i dati"),
  paragraph(
    `Il titolare del trattamento è Middleware. Per qualsiasi domanda o richiesta sui tuoi dati scrivi a ${PRIVACY_EMAIL}.`,
  ),
  heading("Se rispondi a un questionario"),
  paragraph(
    "I questionari servono alle nostre inchieste. Partecipare è libero: puoi non rispondere o interrompere quando vuoi.",
  ),
  bullets(
    "Che cosa raccogliamo: le risposte che dai e la data. Non ti chiediamo il nome e non salviamo il tuo indirizzo IP insieme alle risposte.",
    "Salvataggio durante la compilazione: le risposte vengono salvate mentre compili, anche se non arrivi all’invio. Una copia resta nel tuo browser per 30 giorni al massimo, per farti riprendere da dove eri.",
    "Cookie tecnico: un codice casuale (mw_questionnaire_responder, durata massima 400 giorni) serve a salvare la compilazione e a evitare risposte doppie. Nel nostro archivio le risposte sono collegate a una versione cifrata di quel codice, non al tuo nome.",
    "Recapito: se scegli di lasciarci un’e-mail o un telefono, li usiamo solo per l’inchiesta a cui hai risposto. In quel caso sappiamo che le risposte sono tue, ma restano riservate.",
    "Dati particolari: alcune domande possono riguardare informazioni che la legge protegge in modo speciale. Le usiamo solo per l’inchiesta.",
    "Risposte aperte: non scrivere nomi né dettagli che facciano riconoscere te o altre persone.",
  ),
  paragraph(
    "Trattiamo questi dati sulla base del tuo consenso, che esprimi scegliendo di rispondere (articolo 6, paragrafo 1, lettera a, e, per i dati particolari, articolo 9, paragrafo 2, lettera a, GDPR). Puoi ritirarlo in ogni momento scrivendoci: quanto fatto prima resta valido.",
  ),
  paragraph(
    "Le risposte sono lette solo dalle persone della redazione che lavorano all’inchiesta. Pubblichiamo i risultati in forma aggregata e non pubblichiamo le risposte aperte.",
  ),
  paragraph(
    "Entro 12 mesi dalla chiusura di un questionario cancelliamo i recapiti, i codici e le compilazioni non inviate. Conserviamo le altre risposte, senza questi dati, per il lavoro di inchiesta.",
  ),
  paragraph(
    "Puoi chiederci di cancellare le tue risposte anche prima. Se non hai lasciato un recapito, però, di solito non possiamo sapere quali sono.",
  ),
  heading("Se visiti il sito"),
  bullets(
    "Dati tecnici: per far funzionare e proteggere il sito, i server trattano indirizzo IP, tipo di browser e dispositivo, pagina richiesta, data e ora. Lo facciamo per il nostro legittimo interesse alla sicurezza (articolo 6, paragrafo 1, lettera f, GDPR) e per il tempo necessario a questo scopo.",
    "Statistiche: usiamo Umami, installato sui nostri server, per capire quali contenuti vengono letti. Raccoglie pagina visitata, provenienza, lingua, tipo di browser e dispositivo, area geografica approssimativa e azioni come l’apertura di un contenuto. Non usa cookie né pubblicità e non è attivo mentre compili un questionario. Lo facciamo per il nostro legittimo interesse a migliorare il sito e conserviamo i dati per 13 mesi.",
    "Lettore audio: avanzamento dell’ascolto e preferiti restano nel tuo browser e non ci vengono inviati.",
    "Mappe: quando apri una mappa, il tuo browser scarica le immagini da OpenStreetMap, che riceve il tuo indirizzo IP e l’area visualizzata.",
  ),
  paragraph("Trovi altri dettagli nella Cookie policy."),
  heading("Se compari nei nostri contenuti"),
  paragraph(
    "Articoli, mappe e audio possono contenere dati di chi li ha scritti o delle persone di cui parlano. Li trattiamo per esercitare la libertà di espressione e di informazione, nel rispetto delle regole sull’attività giornalistica. Restano pubblici finché servono all’archivio della rivista. Se un contenuto ti riguarda, puoi scriverci per chiedere una correzione o la rimozione.",
  ),
  heading("Se lavori con la redazione"),
  paragraph(
    "Per chi ha accesso all’area riservata trattiamo nome, e-mail, ruolo, password in forma protetta, dati di accesso e operazioni svolte. Servono a gestire la collaborazione e a proteggere il sito (articolo 6, paragrafo 1, lettere b e f, GDPR). Conserviamo l’account finché dura la collaborazione e il registro delle operazioni per 12 mesi.",
  ),
  heading("Dove sono i dati e chi può riceverli"),
  paragraph(
    "Il sito e l’archivio sono ospitati nell’Unione europea da Hetzner, che ci fornisce i server. Non vendiamo i dati e non li cediamo a enti, datori di lavoro o altri soggetti, salvo obblighi di legge.",
  ),
  paragraph(
    "Se ci scrivi, il messaggio passa per la nostra casella Gmail, gestita da Google. Questo può comportare un trattamento fuori dall’Unione europea, con le garanzie previste dal GDPR.",
  ),
  heading("Come li proteggiamo"),
  paragraph(
    "Le connessioni al sito sono cifrate e all’area riservata accedono solo le persone autorizzate. Facciamo copie di sicurezza periodiche: un dato cancellato può restare in quelle copie ancora per un periodo limitato, prima che vengano sostituite.",
  ),
  heading("I tuoi diritti"),
  paragraph(
    `Puoi chiederci di vedere i tuoi dati, correggerli, cancellarli, riceverne una copia o limitarne l’uso. Puoi anche opporti ai trattamenti basati sul legittimo interesse e ritirare il consenso. Scrivi a ${PRIVACY_EMAIL}: rispondiamo entro un mese.`,
  ),
  paragraph(
    "Se pensi che non abbiamo rispettato le regole, puoi presentare un reclamo al Garante per la protezione dei dati personali (garanteprivacy.it).",
  ),
  heading("Modifiche"),
  paragraph(
    "Se cambiamo il modo in cui trattiamo i dati, aggiorniamo questa pagina e la data in alto.",
  ),
];

const jsonLiteral = (value: unknown) => `'${JSON.stringify(value).replaceAll("'", "''")}'::jsonb`;

export function createPrivacyPolicySql() {
  const contentRich = { type: "doc", content: privacyPolicyBlocks };
  const excerptRich = { type: "doc", content: [paragraph(PRIVACY_POLICY_EXCERPT)] };
  const excerpt = `'${PRIVACY_POLICY_EXCERPT.replaceAll("'", "''")}'`;
  return `UPDATE pages SET excerpt = ${excerpt}, "excerptRich" = ${jsonLiteral(excerptRich)}, "contentRich" = ${jsonLiteral(contentRich)}, "updatedAt" = NOW() WHERE slug = '${PRIVACY_POLICY_SLUG}';\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.stdout.write(createPrivacyPolicySql());
}
