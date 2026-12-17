const articleCountLabel = (count: number) => `${count} ${count === 1 ? "articolo" : "articoli"}`;
const audioCountLabel = (count: number) => `${count} in versione audio`;
const lessonCountLabel = (count: number) => `${count} ${count === 1 ? "incontro" : "incontri"}`;
const paddedNumber = (value: number) => String(value).padStart(2, "0");

export const publicIt = {
  brand: {
    wordmark: "middleware",
    title: "Middleware",
    homeTitle: "Middleware | Laboratorio di inchiesta a Modena",
    titleTemplate: (title: string) => `${title} | Middleware`,
    description:
      "Middleware è un laboratorio di inchiesta a Modena. Ci occupiamo di territorio, conflitto sociale, trasformazioni urbane e contro-formazione.",
    areaServed: "Modena",
    logoAlt: "",
    homeAriaLabel: "Torna all'inizio",
  },
  header: {
    skipToContent: "Salta al contenuto principale",
    openMenu: "Menu",
    openMenuAriaLabel: "Apri menu",
  },
  menu: {
    dialogAriaLabel: "Menu principale",
    close: "Chiudi",
    closeAriaLabel: "Chiudi menu",
    quote_1: "La conoscenza è legata alla lotta.",
    quote_2: "Conosce veramente chi veramente odia.",
  },
  home: {
    hero: {
      issueLabel: (order: number) => `Numero ${String(order).padStart(2, "0")}`,
    },
    editorial: {
      kicker: "Editoriale — il nodo da cui partire",
      cta: "Apri l'editoriale",
      ctaArrow: "→",
    },
    archive: {
      title: "Numeri precedenti",
      description:
        "Ogni numero raccoglie materiali, interviste e contributi attorno a un nodo di inchiesta.",
      archiveLabel: "Apri l'archivio →",
      countLabel: articleCountLabel,
    },
    articleCard: {
      readingTimeLabel: (minutes: number) => `${minutes} min`,
      audioLabel: "Versione audio",
    },
    closing: {
      fallback: "Una traccia conclusiva del percorso.",
    },
    dossier: {
      articlesLabel: "Materiali del numero",
      previewLabel: "Nel prossimo numero",
      audioCountLabel,
      tableOfContentsLabel: "Indice del numero",
      tableOfContentsMenuTitle: "Indice",
      tableOfContentsOpen: "Apri indice del numero",
      tableOfContentsClose: "Chiudi indice del numero",
      issueSwitcherTitle: "Uscite",
      issueSwitcherOpen: "Apri elenco delle uscite",
      issueSwitcherClose: "Chiudi elenco delle uscite",
      searchTitle: "Cerca",
      searchOpen: "Apri ricerca",
      searchClose: "Chiudi ricerca",
      searchClear: "Cancella ricerca",
      searchPlaceholder: "Cerca nel progetto",
      searchLoading: "Ricerca in corso",
      searchError: "La ricerca non è disponibile in questo momento",
      searchErrorTitle: "Ricerca non disponibile",
      searchErrorMessage: "Si è verificato un problema. Riprova tra poco.",
      searchEmpty: (query: string) => `Nessun risultato per “${query}”`,
      searchEmptyTitle: "Nessun risultato",
      searchEmptyMessage: (query: string) => `Non abbiamo trovato contenuti per “${query}”.`,
      searchNoContentMessage: "Non ci sono contenuti disponibili in questo momento.",
      searchResultsLabel: (count: number) => `${count} risultati`,
      searchPopularLabel: "Piu letti",
      searchLatestLabel: "Ultimi pubblicati",
      searchTypeLabel: (
        type:
          | "article"
          | "course"
          | "lesson"
          | "map"
          | "page"
          | "questionnaire"
          | "questionnaireResults",
      ) =>
        ({
          article: "Articolo",
          course: "Contro-formazione",
          lesson: "Incontro",
          map: "Mappatura",
          page: "Pagina",
          questionnaire: "Questionario",
          questionnaireResults: "Risultati",
        })[type],
      searchContext: {
        issue: (positionFromOldest: number) =>
          `Numero ${String(positionFromOldest).padStart(2, "0")}`,
        course: (courseTitle: string) => `Contro-formazione: ${courseTitle}`,
        lessonCount: lessonCountLabel,
        openQuestionnaire: "Aperta, puoi partecipare",
      },
      openingLabel: "Apertura",
      bodyLabel: "Materiali",
      ruptureLabel: "Interruzione",
      closingLabel: "Chiusura",
      courseLabel: "Contro-formazione",
      mapLabel: "Mappa",
      unpaginatedArticlesLabel: "Altri materiali",
    },
    sectionGrid: {
      showAll: (count: number) => `Vedi tutti (${count})`,
      showLess: "Riduci",
    },
    empty: {
      code: "404",
      kicker: "Numero corrente",
      title: "Nessun numero pubblicato",
      description: "Quando un numero sarà pubblicato, la home verrà composta dai suoi contenuti.",
    },
  },
  issuesArchive: {
    metadata: {
      title: "Archivio Magazine",
      description:
        "Tutti i numeri di Middleware: inchieste, contributi e interviste per leggere territori, conflitti e processi.",
    },
    hero: {
      title: "Archivio [[Magazine]]",
      description:
        "I numeri pubblicati da Middleware raccolgono materiali di inchiesta, contro-formazione e restituzione collettiva. Ogni uscita apre un nodo di inchiesta, lo attraversa da prospettive diverse e lo rimette in circolazione come strumento di discussione.",
      totalLabel: (count: number) =>
        `${count} ${count === 1 ? "numero pubblicato" : "numeri pubblicati"}`,
    },
    countLabel: articleCountLabel,
    railAriaLabel: "Elenco dei numeri pubblicati",
    empty: {
      code: "00",
      kicker: "Archivio",
      title: "Nessun numero ancora pubblicato",
      description:
        "Quando un nodo di lavoro sarà pronto per essere restituito, comparirà qui come numero del magazine.",
    },
  },
  articlesArchive: {
    metadata: {
      title: "Articoli",
      description:
        "Tutti gli articoli pubblicati da Middleware: inchieste, interviste e contributi su territorio, conflitto sociale e trasformazioni urbane.",
    },
    hero: {
      title: "Tutti gli [[articoli]]",
      description:
        "L'elenco completo degli articoli pubblicati, in ordine dal più recente. Ogni pezzo nasce dentro un numero del magazine, ma resta leggibile anche da solo come tassello di un'inchiesta più larga.",
      totalLabel: (count: number) =>
        `${count} ${count === 1 ? "articolo pubblicato" : "articoli pubblicati"}`,
    },
    empty: {
      code: "00",
      kicker: "Articoli",
      title: "Nessun articolo ancora pubblicato",
      description:
        "Quando il primo numero verrà pubblicato, i suoi articoli compariranno qui in elenco.",
    },
  },
  issuePage: {
    empty: {
      code: "404",
      kicker: "Uscita",
      title: "Numero non disponibile",
      description: "Il numero richiesto non è pubblicato o non è più disponibile nell'archivio.",
    },
  },
  articlePage: {
    audioCta: "Ascolta l'articolo",
    audioUnsupported: "Il tuo browser non supporta la riproduzione audio.",
    issuePrefix: "Dal numero:",
    viewIssue: "Apri il numero →",
    relatedArticlesTitle: "Articoli correlati",
  },
  listenPage: {
    backToArticle: "Torna all'articolo",
    title: "Audiolettura",
    notFoundTitle: "Audiolettura non trovata",
    metadataTitle: (title: string) => `Ascolta l'articolo: ${title}`,
    syncedText: "Testo in ascolto",
    playingStatus: "Audiolettura in riproduzione",
    pausedStatus: "Audiolettura in pausa",
    retryPlayback: "Riprova",
    progressAriaLabel: "Avanzamento audiolettura",
    progressValueText: (current: string, duration: string) => `${current} di ${duration}`,
    seekBackward: "Torna indietro di 15 secondi",
    play: "Avvia audiolettura",
    pause: "Metti in pausa",
    seekForward: "Vai avanti di 15 secondi",
    speed: (rate: string) => `Velocità ${rate}`,
    playbackError: "Non riesco ad avviare l'audio. Riprova tra poco.",
    transcriptLoading: "Caricamento trascrizione",
    controlsAriaLabel: "Controlli audio",
    addBookmark: "Aggiungi segnalibro",
    removeBookmark: "Rimuovi segnalibro",
    transcriptUnavailable: (content: string) =>
      `Il testo sincronizzato non è disponibile per ${content}.`,
    articleContentLabel: "questo articolo",
    lessonContentLabel: "questo incontro",
  },
  formazione: {
    metadata: {
      title: "Contro-formazione",
      description:
        "Percorsi di contro-formazione collettiva per costruire strumenti comuni di lettura, inchiesta e intervento.",
    },
    hero: {
      title: "[[Contro-formazione]]",
      description:
        "La contro-formazione è lo spazio in cui rallentare, ragionare insieme, mettere a disposizione la propria conoscenza. Non teoria separate dalla pratica, ma momenti per costruire strumenti comuni di lettura, inchiesta e intervento.",
      totalLabel: (count: number) =>
        `${count} ${count === 1 ? "percorso di contro-formazione pubblicato" : "percorsi di contro-formazione pubblicati"}`,
    },
    lessonsCountLabel: lessonCountLabel,
    railAriaLabel: "Elenco dei momenti di contro-formazione collettiva pubblicati",
    empty: {
      code: "00",
      kicker: "Contro-formazione",
      title: "Nessun percorso pubblicato",
      description:
        "Quando un percorso di contro-formazione sarà pronto, comparirà qui con i suoi incontri.",
    },
  },
  coursePage: {
    lessonsHeading: "Incontri",
    lessonsCountLabel: lessonCountLabel,
    readingTimeLabel: (minutes: number) => `${minutes} min`,
    audioLabel: "Audio",
    archive: {
      title: "Altri percorsi",
      description: "Continua ad attraversare gli altri percorsi di contro-formazione pubblicati.",
      archiveLabel: "Tutti i percorsi",
    },
    empty: {
      code: "404",
      kicker: "Contro-formazione",
      title: "Percorso non disponibile",
      description: "Il momento di contro-formazione richiesto non è disponibile.",
    },
  },
  lessonPage: {
    audioCta: "Ascolta l'incontro",
    backToCourse: "Torna alla contro-formazione",
    otherLessonsTitle: "Altri incontri",
    viewCourse: "Visualizza la contro-formazione  →",
    previousLabel: "Incontro precedente",
    nextLabel: "Incontro successivo",
    lessonLabel: (value: number) => `Incontro ${paddedNumber(value)}`,
    readingTimeLabel: (minutes: number) => `${minutes} min`,
    audioLabel: "Audio",
    listen: {
      backToLesson: "Torna all'incontro",
      metadataTitle: (title: string) => `Ascolta l'incontro: ${title}`,
      notFoundTitle: "Audiolettura non trovata",
    },
  },
  metadata: {
    staticPageNotFound: "Pagina non trovata",
    issueNotFound: "Uscita non trovata",
    articleNotFound: "Articolo non trovato",
    courseNotFound: "Contro-formazione non trovata",
    lessonNotFound: "Incontro non trovato",
    questionnaireNotFound: "Questionario non trovato",
    questionnaireReportNotFound: "Analisi non trovata",
    mapNotFound: "Mappatura non trovata",
  },
  system: {
    notFoundCode: "404",
    notFoundKicker: "Pagina",
    notFoundTitle: "Pagina non trovata",
    notFoundDescription: "Il contenuto richiesto non è disponibile o non esiste più.",
    errorCode: "500",
    errorKicker: "Sistema",
    errorTitle: "Qualcosa non ha funzionato",
    errorDescription: "Riprova tra poco oppure torna alla pagina principale.",
    goHome: "Torna alla home",
    retry: "Riprova",
  },
  issueFormat: {
    monthsShort: [
      "Gen",
      "Feb",
      "Mar",
      "Apr",
      "Mag",
      "Giu",
      "Lug",
      "Ago",
      "Set",
      "Ott",
      "Nov",
      "Dic",
    ],
    seasons: {
      spring: "Primavera",
      summer: "Estate",
      autumn: "Autunno",
      winter: "Inverno",
    },
    number: (positionFromOldest: number) => `N. ${String(positionFromOldest).padStart(2, "0")}`,
  },
  staticPage: {
    updatedPrefix: "Ultimo aggiornamento:",
  },
  loading: {
    content: "Caricamento contenuti in corso.",
  },
  questionnaireInvite: {
    kicker: "Questionario",
    fallbackLede: "Un’inchiesta si fa con chi le cose le vive. Ci servono anche le tue risposte.",
    minutesLabel: (minutes: number) => `Circa ${minutes} minuti`,
    moreOptions: (count: number) =>
      count === 1 ? "e un’altra opzione" : `e altre ${count} opzioni`,
  },
  questionnaireReport: {
    results: "Risultati",
    analysis: "Analisi",
    readingMinutes: (minutes: number) => `${minutes} min di lettura`,
    source: (title: string) => `Questionario “${title}”`,
    publishedLabel: "Pubblicata",
    questionnaireLabel: "Questionario",
  },
  questionnaire: {
    skipToQuestionnaire: "Vai al questionario",
    exit: "Esci",
    loading: "Caricamento questionario in corso.",
    submitError:
      "Non è stato possibile inviare il questionario. Le risposte restano salvate su questo dispositivo: riprova tra poco.",
    submitRateLimited:
      "Hai effettuato troppi tentativi in poco tempo. Attendi qualche minuto e invia di nuovo: le risposte restano salvate.",
    defaultStepTitle: "Domande",
    validation: {
      required: "Campo obbligatorio.",
      invalidFormat: "Inserisci un valore valido.",
      minCharacters: (minimum: number) =>
        minimum === 1 ? "Inserisci almeno 1 carattere." : `Inserisci almeno ${minimum} caratteri.`,
      maxCharacters: (maximum: number) =>
        maximum === 1
          ? "Inserisci al massimo 1 carattere."
          : `Inserisci al massimo ${maximum} caratteri.`,
      minOptions: (minimum: number) =>
        minimum === 1 ? "Seleziona almeno 1 opzione." : `Seleziona almeno ${minimum} opzioni.`,
      maxOptions: (maximum: number) =>
        maximum === 1
          ? "Seleziona al massimo 1 opzione."
          : `Seleziona al massimo ${maximum} opzioni.`,
      minValue: (minimum: number) => `Inserisci un valore non inferiore a ${minimum}.`,
      maxValue: (maximum: number) => `Inserisci un valore non superiore a ${maximum}.`,
      integer: "Inserisci un numero intero.",
      invalidEmail: "Inserisci un indirizzo email valido.",
      invalidUrl: "Inserisci un indirizzo web valido, completo di https://.",
      invalidDate: "Inserisci una data valida.",
      dateTooEarly: (minimum: string) => `Inserisci una data non precedente al ${minimum}.`,
      dateTooLate: (maximum: string) => `Inserisci una data non successiva al ${maximum}.`,
      invalidOption: "Seleziona una delle opzioni disponibili.",
      otherRequired: "Specifica la risposta.",
      gridRowsRequired: "Rispondi per ogni riga.",
      invalidValue: "Controlla il valore inserito.",
      summary: "Completa o correggi i campi evidenziati per continuare.",
    },
    defaultCompletionCta: "Torna alla rivista",
    closedCta: "Torna alla rivista",
    closedCode: "Fine",
    privacyLinkLabel: "Informativa privacy",
    progressSavedNotice:
      "Quello che scrivi viene salvato in forma anonima mentre compili, anche se non arrivi in fondo.",
    characterCount: (current: number, maximum: number) => `${current} / ${maximum}`,
    scaleEnd: (value: number, label: string) => `${value} · ${label}`,
    introMeta: (minutes: number, sections: number) =>
      `${minutes} minuti · ${sections === 1 ? "1 sezione" : `${sections} sezioni`}`,
    resumeCta: "Riprendi",
    restartCta: "Ricomincia",
    startCta: "Inizia",
    progressLabel: (current: number, total: number) => `Sezione ${current} di ${total}`,
    questionProgress: (answered: number, total: number) =>
      total === 1 ? `${answered} di 1 domanda` : `${answered} di ${total} domande`,
    other: {
      inputLabel: (label: string) => `${label}: specifica la risposta`,
      placeholder: "Specifica la risposta",
    },
    review: {
      title: "Riepilogo",
      empty: "Non ci sono domande a cui rispondere.",
      unanswered: "Non risposto",
      edit: "Modifica",
      editStep: (title: string) => `Modifica le risposte della sezione ${title}`,
      backToReview: "Torna al riepilogo",
      consentGiven: "Sì",
      consentNotGiven: "No",
      gridRow: (row: string, column: string) => `${row}: ${column}`,
    },
    submitting: "Invio in corso...",
    submittingStatus: "Invio del questionario in corso",
  },
  maps: {
    kicker: "Mappatura",
    placesCount: (count: number) => (count === 1 ? "1 luogo" : `${count} luoghi`),
    previewAttribution: "© OpenStreetMap",
    updatedOn: (date: string) => `Aggiornata a ${date}`,
    allPlaces: "Tutti i luoghi",
    backToPlace: "Torna al luogo",
    placeKicker: (position: string, total: string) => `Luogo ${position} / ${total}`,
    placePosition: (position: string, total: string) => `${position} / ${total}`,
    previousPlace: "Luogo precedente",
    nextPlace: "Luogo successivo",
    nextPlaceKicker: (position: string) => `Luogo successivo · ${position}`,
    searchLabel: "Cerca un luogo",
    searchPlaceholder: (count: number) => `Cerca tra ${count} luoghi`,
    noResults: "Nessun luogo corrisponde alla ricerca.",
    itemsListAriaLabel: "Elenco dei luoghi",
    zoomIn: "Ingrandisci",
    zoomOut: "Riduci",
    unavailable: "Mappa non disponibile",
    attribution: "&copy; OpenStreetMap contributors",
  },
  questionnaireRules: {
    operators: {
      equals: "è uguale a",
      notEquals: "è diversa da",
      isOneOf: "è una tra",
      isNoneOf: "non è nessuna tra",
      includes: "include",
      notIncludes: "non include",
      includesAny: "include almeno una tra",
      includesAll: "include tutte",
      selectedAtLeast: "ha un numero di selezioni almeno pari a",
      selectedAtMost: "ha un numero di selezioni al massimo pari a",
      greaterThan: "è maggiore di",
      greaterThanOrEqual: "è maggiore o uguale a",
      lessThan: "è minore di",
      lessThanOrEqual: "è minore o uguale a",
      between: "è compresa tra",
      answered: "ha una risposta",
      notAnswered: "non ha una risposta",
    },
    dateOperators: {
      equals: "è il",
      notEquals: "non è il",
      greaterThan: "è successiva al",
      greaterThanOrEqual: "è dal",
      lessThan: "è precedente al",
      lessThanOrEqual: "è entro il",
      between: "è compresa tra il",
    },
    consentGiven: "è accettato",
    consentNotGiven: "non è accettato",
    rangeSeparator: " e ",
    listSeparator: ", ",
    matchAll: " e ",
    matchAny: " oppure ",
    quoted: (label: string) => `«${label}»`,
    audience: (shown: string, total: string) => `Mostrata a ${shown} su ${total}`,
    audienceRule: (description: string) => `Solo se ${description}`,
    audienceRulesSeparator: "; inoltre ",
    audienceEndRule: (description: string) =>
      `Non mostrata a chi ha terminato prima il questionario (${description})`,
    audiencePartsSeparator: ". ",
  },
  questionnaireAnalysis: {
    emptyResults: "Nessun dato aggregato disponibile.",
    validResponses: "Risposte valide",
    count: "Conteggio",
    percentage: "Percentuale",
    value: "Valore",
    interval: "Intervallo",
    answer: "Risposta",
    period: "Periodo",
    hour: "Ora",
    tableCaption: (label: string) => `Tabella dei risultati: ${label}`,
    hourTableCaption: (label: string) => `Tabella dei risultati per fascia oraria: ${label}`,
    suppressedResults: "Troppe poche risposte per mostrare il dato.",
    halfOpenInterval: (from: string, to: string) => `da ${from} a meno di ${to}`,
    conditionalOptionNote: "su chi poteva sceglierla",
    conditionalOptionSuppressedNote: "troppo poche persone potevano sceglierla",
    hiddenPercentage: "Dato non mostrato",
    gridRow: "Voce",
    gridTableCaption: (label: string) => `Tabella dei risultati per voce: ${label}`,
    gridSuppressedRow: "Troppe poche risposte per questa voce.",
  },
  schema: {
    learningResourceType: "Lezione",
  },
  richText: {
    noteReferenceAriaLabel: (number: number) => `Vai alla nota ${number}`,
    notesTitle: "Note",
    noteBackAriaLabel: (number: number) => `Torna al riferimento della nota ${number}`,
  },
  seo: {
    llms: {
      mainPagesHeading: "## Pagine principali",
      homepageDescription: "- [Homepage]: il numero corrente e l'archivio editoriale.",
      articlesDescription: "- [Articoli]: tutti gli articoli pubblicati.",
      archiveDescription: "- [Archivio]: i numeri pubblicati del magazine.",
      formazioneDescription: "- [Contro-formazione]: percorsi e incontri di formazione collettiva.",
      aboutDescription: "- [Chi siamo]: identita e progetto editoriale.",
      contentHeading: "## Contenuti",
      articlesDetails: "- Gli articoli sono disponibili in pagine canoniche sotto /articoli/:slug.",
      issuesDetails: "- Le uscite del magazine sono disponibili sotto /uscite/:slug.",
      coursesDetails:
        "- I percorsi di contro-formazione sono disponibili sotto /contro-formazione/:courseSlug.",
      lessonsDetails:
        "- Gli incontri sono disponibili sotto /contro-formazione/:courseSlug/:lessonSlug.",
      feedHeading: "## Feed",
      rssLabel: "- [RSS]",
    },
  },
  cookieConsent: {
    kicker: "Privacy e cookie",
    acknowledge: {
      title: "Statistiche senza profilazione",
      description:
        "Usiamo statistiche cookieless e aggregate per capire quali contenuti vengono letti, da dove arrivano le visite e come migliorare il lavoro editoriale. Non usiamo cookie di profilazione, pubblicità, remarketing o identificatori personali. La presa visione viene salvata su questo dispositivo fino alla scadenza o al prossimo aggiornamento delle informative.",
    },
    consent: {
      title: "Preferenze privacy",
      description:
        "Usiamo statistiche cookieless e aggregate per capire quali contenuti vengono letti, da dove arrivano le visite e come migliorare il lavoro editoriale. Non usiamo cookie di profilazione, pubblicità, remarketing o identificatori personali. Puoi consentire o rifiutare queste misurazioni: la scelta viene salvata su questo dispositivo fino alla scadenza o al prossimo aggiornamento delle informative.",
    },
    privacyLink: "Privacy policy",
    cookieLink: "Cookie policy",
    understand: "Ho capito",
    accept: "Consenti",
    reject: "Rifiuta",
  },
  labels: {
    articleCount: articleCountLabel,
  },
  footer: {
    sections: {
      title: "Sezioni",
    },
    legalPages: {
      title: "Legale",
    },
    legal: `© ${new Date().getFullYear()} Middleware — Laboratorio di inchiesta`,
    issueMeta: "I contenuti possono circolare, essere discussi e riutilizzati.",
  },
} as const;
