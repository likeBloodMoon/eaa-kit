import type { ReportMessages } from './index.ts'

const n = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`
const pages = (value: number) => n(value, 'pagina', 'pagine')
const issues = (value: number) => n(value, 'violazione', 'violazioni')
const elements = (value: number) => n(value, 'elemento', 'elementi')

const it: ReportMessages = {
  lang: 'it',
  title: 'Verifica di accessibilità',
  impacts: {
    critical: 'critico',
    serious: 'grave',
    moderate: 'moderato',
    minor: 'lieve',
    unclassified: 'non classificato',
  },
  verdict: {
    unfinished: 'Verifica non completata',
    unfinishedDetail: (value) =>
      `Non è stato possibile verificare ${pages(value)}, quindi non c’è un esito.`,
    fail: 'Violazioni trovate',
    failDetail: (value, level) => `${issues(value)} di livello «${level}» o superiore.`,
    below: 'Nessuna violazione sopra la soglia',
    belowDetail: (value, level) =>
      `${issues(value)} sotto il livello «${level}», che non ${value === 1 ? 'fa' : 'fanno'} fallire la verifica.`,
    partial: 'Nessuna violazione trovata, ma non è stato verificato tutto il sito',
    partialDetail: (missed, value) =>
      `${missed}. Questo rapporto descrive ${pages(value)}, non l’intero sito.`,
    pass: 'Nessuna violazione trovata',
    passDetail: 'I test automatici non hanno nulla da segnalare.',
  },
  missed: {
    unreachable: (value) => n(value, 'pagina non raggiungibile', 'pagine non raggiungibili'),
    errored: (value) => n(value, 'pagina non verificata', 'pagine non verificate'),
    truncated: 'verifica interrotta al limite di pagine',
  },
  baseline: {
    heading: 'Rispetto allo stato di riferimento',
    added: (value, level) =>
      `<strong>${value}</strong> ${value === 1 ? 'nuova violazione' : 'nuove violazioni'} di livello «${level}» o superiore, ${value === 1 ? 'assente' : 'assenti'} dallo stato di riferimento`,
    accepted: (value) =>
      `<strong>${value}</strong> ${value === 1 ? 'elemento ancora accettato' : 'elementi ancora accettati'} dallo stato di riferimento`,
    stale: (value) =>
      `<strong>${value}</strong> ${value === 1 ? 'voce dello stato di riferimento non più trovata' : 'voci dello stato di riferimento non più trovate'}: problema corretto, oppure l’elemento non c’è più`,
    expired: (value) =>
      `<strong>${value}</strong> ${value === 1 ? 'voce dello stato di riferimento è scaduta e non nasconde' : 'voci dello stato di riferimento sono scadute e non nascondono'} più nulla`,
  },
  scoreboard: { violations: 'violazioni', notEvaluated: 'non valutate' },
  issues: {
    heading: 'Che cosa correggere',
    distinct: (value) => `${n(value, 'elemento distinto', 'elementi distinti')} da correggere.`,
    spread: (value, distinct) =>
      `${issues(value)} in tutto il sito, dovute a ${n(distinct, 'solo elemento', 'elementi distinti')}.`,
    fix: 'Soluzione.',
    more: (value) => `… e ${n(value, 'altro elemento', 'altri elementi')}`,
    writtenIn: 'Scritto in',
    foundOn: (value) => `Trovato su ${pages(value)}.`,
    shared: 'Identico su tutte: probabilmente un unico componente condiviso.',
    source: 'Origine:',
    pages,
  },
  run: {
    heading: 'La verifica',
    directory: 'Cartella',
    baseUrl: 'URL di base',
    redirected: 'Reindirizzamento',
    pages: 'Pagine',
    foundVia: 'Pagine trovate tramite',
    engine: 'Motore',
    browserless: 'jsdom (senza browser)',
    threshold: 'Soglia',
    thresholdValue: (level) => `la verifica fallisce dal livello «${level}» in su`,
    generated: 'Generato',
    reused: 'Riutilizzate',
    reusedValue: (value) =>
      `${n(value, 'pagina invariata', 'pagine invariate')} dall’ultima verifica: è stato riutilizzato il risultato precedente`,
    redirectedValue: (from, to, statuses, reason) =>
      `${from} reindirizza a ${to} (${statuses}; ${reason}), quindi questo rapporto riguarda ${to}`,
    redirectReasons: {
      'same-site': 'lo stesso sito a un altro indirizzo',
      flag: 'seguito perché era impostato --redirects follow',
      prompt: 'seguito perché confermato su richiesta',
    },
    discovery: {
      directory: 'i file nella cartella di build',
      manifest: 'l’elenco di pagine della build e i link',
      sitemap: 'sitemap.xml e i link',
      links: 'i link a partire dalla pagina iniziale',
    },
  },
  notMeasured: {
    heading: 'Che cosa non è stato verificato',
    intro: (value) =>
      `Questo rapporto riguarda ${pages(value)}. Non descrive l’intero sito, e un esito senza problemi non vale per ciò che è elencato qui.`,
    truncated: (value) =>
      `La verifica si è fermata al limite di pagine: oltre ${pages(value)} non è stato scaricato nulla. Aumentare <code>--max-pages</code> per andare oltre.`,
    errored: (value) =>
      `${pages(value)} ${value === 1 ? 'è stata scaricata ma non è stato possibile verificarla, e non è conteggiata' : 'sono state scaricate ma non è stato possibile verificarle, e non sono conteggiate'} in nessun punto di questo rapporto.`,
    unreachable: (value) => `${n(value, 'pagina non raggiungibile', 'pagine non raggiungibili')}:`,
    more: (value) => `… e ${n(value, 'altra pagina', 'altre pagine')}.`,
  },
  summary: {
    heading: 'Riepilogo',
    violations: (value, withViolations, total, affected) =>
      `<strong>${issues(value)}</strong> su ${withViolations} di ${pages(total)}, in ${elements(affected)}`,
    failing: (value, level) => `<strong>${value}</strong> di livello «${level}» o superiore`,
    needsReview: (value) =>
      `<strong>${value}</strong> ${value === 1 ? 'regola richiede' : 'regole richiedono'} una verifica manuale`,
    notEvaluated: (value) =>
      `<strong>${value}</strong> ${value === 1 ? 'regola non valutata' : 'regole non valutate'} da questo motore`,
    accepted: (value) =>
      `<strong>${value}</strong> ${value === 1 ? 'elemento accettato dallo stato di riferimento e non conteggiato' : 'elementi accettati dallo stato di riferimento e non conteggiati'} sopra`,
    passes: (passes, inapplicable) =>
      `<strong>${passes}</strong> risultati di regole sono stati controllati e rispettati, e per <strong>${inapplicable}</strong> non c’era nulla da controllare sulla pagina. I due numeri sono tenuti separati e mai sommati: una regola senza nulla da controllare non è una regola rispettata, e una pagina senza immagini non dimostra nulla sui testi alternativi.`,
  },
  pages: {
    heading: 'Pagine',
    notAudited: 'Non verificata',
    clean: 'Nessuna violazione.',
    cleanNew: 'Nessuna nuova violazione.',
    needsReview: 'richiede una verifica manuale',
    review: 'Qui deve decidere una persona:',
    accepted:
      'Accettati dallo stato di riferimento. Sono comunque violazioni, non conteggiate sopra:',
    elements,
    more: (value) => `e ${n(value, 'altro elemento', 'altri elementi')}`,
    noCriterion: 'Nessun criterio di successo associato',
    passed: (value) => n(value, 'rispettata', 'rispettate'),
    notApplicable: (value) => n(value, 'non applicabile', 'non applicabili'),
    toReview: (value) => `${value} da verificare`,
    notEvaluated: (value) => n(value, 'non valutata', 'non valutate'),
  },
  notEvaluated: {
    heading: 'Non valutate',
    intro:
      'Su queste regole il motore non è arrivato a un esito. Non sono mai indicate come rispettate. Per ognuna è scritto che cosa controllare a mano, perché i test automatici trovano solo una minoranza delle barriere e le altre sono qui.',
    onPages: (value) => `su ${pages(value)}`,
    browser: 'Oppure ripetere la verifica con <code>--browser</code>.',
  },
  coverage: {
    heading: 'Copertura di WCAG 2.2 AA',
    intro: (total, manual, evaluated) =>
      `Dei ${total} criteri di successo dei livelli A e AA, <strong>${manual}</strong> non possono essere controllati da nessun motore automatico e richiedono una persona. Questa verifica è arrivata a un esito su <strong>${evaluated}</strong>.`,
    evaluated: (value) => `<strong>${value}</strong> valutati qui`,
    notEvaluated: (value) => `<strong>${value}</strong> non valutati da questo motore`,
    browserWould: (value) =>
      ` (una verifica in un browser reale risponderebbe a ${value} di questi)`,
    nothingToCheck: (value) =>
      `<strong>${value}</strong> con regole che non hanno trovato nulla da controllare su questo sito`,
    noRule: (value) => `<strong>${value}</strong> senza alcuna regola automatica`,
    note: 'Questi quattro numeri sono tenuti separati, mai sommati né trasformati in un punteggio. La maggior parte delle WCAG non si può automatizzare, e una percentuale farebbe sembrare questo limite una misura del sito.',
    criterion: 'Criterio di successo',
    level: 'Livello',
    thisRun: 'Questa verifica',
    status: {
      evaluated: 'Valutato',
      'not-evaluated': 'Questo motore non ha potuto valutarlo',
      'nothing-to-check': 'Le regole non hanno trovato nulla da controllare su questo sito',
      'no-automated-rule': 'Nessuna regola automatica: deve controllarlo una persona',
    },
    browserAnswers: '(un browser reale risponderebbe)',
  },
  review: {
    recorded: (value) =>
      `Una persona ha registrato un risultato per ${value} dei criteri non raggiunti da questa verifica`,
    notMet: (value) => `${value} di questi come non ${value === 1 ? 'soddisfatto' : 'soddisfatti'}`,
    notCounted: (value) =>
      n(value, 'altra voce non è stata conteggiata', 'altre voci non sono state conteggiate'),
    claim: 'È la dichiarazione di una persona, non una misura.',
    caveat:
      'eaa-kit non può controllare che queste dichiarazioni siano vere: le riporta per quello che sono.',
    checked: (by, on, result) =>
      `controllato a mano${by === undefined ? '' : ` da ${by}`} (${on}): ${result}`,
    noDate: 'senza data',
    because: (reason) => `, non conteggiato: ${reason}`,
    ignored: {
      'engine-reached-a-verdict': 'qui questa verifica è arrivata a un proprio esito',
      stale: 'più vecchio dell’età massima fissata per questa verifica',
      undated: 'senza data, mentre era fissata un’età massima',
    },
    results: {
      met: 'soddisfatto',
      'not-met': 'non soddisfatto',
      'not-applicable': 'non applicabile',
    },
  },
  footer: {
    generated: (link) =>
      `Generato con ${link}. I test automatici trovano solo una minoranza delle barriere: non possono giudicare se un testo alternativo è corretto, se una pagina ha senso nell’ordine di lettura o se un modulo si può davvero compilare con un lettore di schermo.`,
    claim:
      '<strong>Un rapporto senza problemi non è una dichiarazione di conformità.</strong> Significa che questo motore non ha trovato nulla, non che il sito sia accessibile.',
  },
  placeholders: {
    'lang="de-AT"': 'lang="it"',
    'lang="de"': 'lang="it"',
    'What this image shows': 'Che cosa mostra questa immagine',
    'Where this link goes': 'Dove porta questo link',
    'What this button does': 'Che cosa fa questo pulsante',
    'What this frame contains': 'Che cosa contiene questo frame',
  },
  rules: {
    'image-alt': {
      help: 'Le immagini devono avere un testo alternativo',
      why: 'Un lettore di schermo annuncia questa immagine con il nome del file, oppure la salta del tutto.',
      fix: 'Aggiungere un testo alternativo che descriva ciò che l’immagine comunica. Se è decorativa o ripete il testo accanto, usare alt="", così viene saltata di proposito e non per caso.',
    },
    'link-name': {
      help: 'I link devono avere un testo riconoscibile',
      why: 'Un lettore di schermo dice solo «link»: per sapere dove porta bisogna seguirlo.',
      fix: 'Dare un testo al link. Se la grafica prevede solo un’icona, mantenerla e aggiungere un testo nascosto visivamente o un aria-label.',
    },
    'button-name': {
      help: 'I pulsanti devono avere un testo riconoscibile',
      why: 'Un lettore di schermo dice solo «pulsante»: per sapere che cosa fa bisogna premerlo.',
      fix: 'Dare un testo al pulsante, o un aria-label se mostra solo un’icona.',
    },
    'html-has-lang': {
      help: 'L’elemento <html> deve avere l’attributo lang',
      why: 'Un lettore di schermo legge la pagina nella sua lingua predefinita: un testo italiano letto con la pronuncia inglese è quasi incomprensibile.',
      fix: 'Indicare la lingua della pagina nell’attributo lang di <html>.',
    },
    'html-lang-valid': {
      help: 'L’attributo lang di <html> deve avere un valore valido',
      why: 'Con un codice di lingua sconosciuto il lettore di schermo deve tirare a indovinare, come se il codice non ci fosse.',
      fix: 'Usare un codice BCP 47 valido: it, it-CH, en-GB.',
    },
    'document-title': {
      help: 'Il documento deve avere un elemento <title>',
      why: 'Il titolo è la prima cosa che un lettore di schermo annuncia, ed è ciò che mostrano la scheda e il segnalibro. Senza, le pagine del sito non si distinguono tra loro.',
      fix: 'Aggiungere un <title> nell’intestazione del documento, con il nome della pagina prima di quello del sito.',
    },
    label: {
      help: 'I campi dei moduli devono avere un’etichetta',
      why: 'Un lettore di schermo annuncia questo campo senza nome: non si capisce che cosa scrivere.',
      fix: 'Dare al campo un <label for="…">, o un aria-label se la grafica non prevede un’etichetta visibile. Un placeholder non è un’etichetta: sparisce appena si scrive.',
    },
    'form-field-multiple-labels': {
      help: 'Un campo non deve avere più etichette',
      why: 'I lettori di schermo non concordano su quale etichetta annunciare: ciò che si sente dipende dal programma.',
      fix: 'Lasciare una sola etichetta e mettere il resto al suo interno o in aria-describedby.',
    },
    'aria-allowed-attr': {
      help: 'Gli attributi ARIA devono essere ammessi per il ruolo',
      why: 'Un attributo ARIA non ammesso dal ruolo viene ignorato o, peggio, cambia il modo in cui l’elemento è annunciato senza che nessuno lo volesse.',
      fix: 'Togliere l’attributo, o scegliere un ruolo che lo ammetta.',
    },
    'aria-required-attr': {
      help: 'Gli attributi ARIA obbligatori devono essere presenti',
      why: 'Il ruolo promette uno stato che manca: il lettore di schermo annuncia il controllo senza dire se è spuntato, espanso o selezionato.',
      fix: 'Aggiungere gli attributi richiesti dal ruolo e aggiornarli quando lo stato cambia.',
    },
    'aria-valid-attr-value': {
      help: 'Gli attributi ARIA devono avere valori validi',
      why: 'Un aria-labelledby o aria-describedby che punta a un id assente dalla pagina lascia l’elemento senza nome.',
      fix: 'Farlo puntare a un elemento esistente, o togliere l’attributo ed etichettare direttamente l’elemento.',
    },
    'aria-hidden-focus': {
      help: 'Un elemento nascosto con aria-hidden non deve ricevere il focus',
      why: 'L’elemento è nascosto ai lettori di schermo ma raggiungibile da tastiera: scorrendo la pagina con Tab si arriva su qualcosa che il programma non sa descrivere.',
      fix: 'Togliere aria-hidden, oppure escludere l’elemento dall’ordine di tabulazione con tabindex="-1" e disattivando il controllo.',
    },
    'heading-order': {
      help: 'I livelli dei titoli devono aumentare di uno alla volta',
      why: 'Con un lettore di schermo ci si sposta tra i titoli. Un livello saltato sembra una sezione mancante.',
      fix: 'Aumentare i livelli di uno alla volta. Se il salto serviva per la dimensione, usare il livello giusto e impostare la dimensione nel CSS.',
    },
    'empty-heading': {
      help: 'I titoli non devono essere vuoti',
      why: 'Compare nell’elenco dei titoli usato per spostarsi con un lettore di schermo, senza nulla da leggere.',
      fix: 'Dare un testo al titolo, o toglierlo e applicare lo stile all’elemento che lo contiene.',
    },
    'landmark-one-main': {
      help: 'Il documento deve avere un’area principale',
      why: 'Senza area principale non si può «saltare al contenuto»: con un lettore di schermo si riascolta tutta la navigazione a ogni pagina.',
      fix: 'Racchiudere il contenuto della pagina in <main>, una volta per pagina.',
    },
    region: {
      help: 'Tutto il contenuto della pagina deve stare in aree (landmark)',
      why: 'Il contenuto fuori da un’area non si raggiunge spostandosi tra le aree: si trova solo leggendo la pagina dall’inizio.',
      fix: 'Mettere il contenuto in <header>, <nav>, <main> o <footer>.',
    },
    list: {
      help: '<ul> e <ol> devono contenere direttamente solo <li>',
      why: 'Un lettore di schermo annuncia «elenco di N elementi» e permette di saltarlo. Qualsiasi altra cosa tra i <li> falsa il conteggio.',
      fix: 'Rendere <li> ogni figlio diretto di <ul> o <ol>, e spostare il resto dentro uno di essi.',
    },
    listitem: {
      help: 'Un <li> deve stare in un <ul> o in un <ol>',
      why: 'Un <li> fuori da un elenco è annunciato come testo normale: chi non vede la pagina non sa che gli elementi sono raggruppati.',
      fix: 'Mettere l’elemento in un <ul> o in un <ol>.',
    },
    'duplicate-id-aria': {
      help: 'Gli id usati da ARIA e dalle etichette devono essere unici',
      why: 'Un riferimento ARIA prende il primo elemento che corrisponde, quindi uno di questi ha l’etichetta sbagliata senza che nulla lo segnali.',
      fix: 'Rendere unici gli id. Se vengono da un componente usato più volte, ricavare l’id da una proprietà o da un suffisso generato.',
    },
    'color-contrast': {
      help: 'Il testo deve avere un contrasto sufficiente con lo sfondo',
      why: 'Un testo così simile allo sfondo è illeggibile per molte persone ipovedenti, e per chiunque in pieno sole.',
      fix: 'Portare il contrasto a 4,5:1 per il testo normale, o a 3:1 per quello grande o in grassetto. Controllare anche gli stati hover, focus, visitato, disattivato e placeholder: sono quelli che si dimenticano più spesso.',
    },
    'link-in-text-block': {
      help: 'I link nel testo devono distinguersi anche senza il colore',
      why: 'Un link che si distingue dal paragrafo solo per il colore è invisibile a chi non riconosce quei colori.',
      fix: 'Sottolineare i link nei paragrafi, oppure dare loro un contrasto di 3:1 con il testo circostante oltre a quello con lo sfondo.',
    },
    'target-size': {
      help: 'Le aree cliccabili devono essere abbastanza grandi o distanziate',
      why: 'Un’area così piccola è difficile da centrare per chi ha un tremore, e per tutti sul telefono.',
      fix: 'Rendere l’area cliccabile di almeno 24×24 pixel CSS, con spazio interno invece che con un’icona più grande.',
    },
    'frame-title': {
      help: 'I frame devono avere un titolo',
      why: 'Un lettore di schermo dice solo «frame»: per sapere che cosa contiene bisogna entrarci.',
      fix: 'Aggiungere un attributo title che dica che cosa contiene il frame.',
    },
    'meta-viewport': {
      help: 'Lo zoom non deve essere bloccato',
      why: 'Se lo zoom è bloccato, chi ha bisogno di un testo più grande non può leggere la pagina sul telefono.',
      fix: 'Togliere user-scalable=no e ogni maximum-scale inferiore a 5 dal meta tag viewport.',
    },
  },
  frameworkFixes: {
    next: {
      'image-alt':
        'next/image richiede alt: se qui è vuoto, vale \'\' oppure è stato usato un semplice <img>. Dare un testo vero, o alt="" solo se l’immagine ripete il testo accanto.',
      'html-has-lang':
        'Impostare lang su <html> in app/layout.tsx (App Router) o in pages/_document.tsx (Pages Router). Da un componente di pagina non arriva al documento.',
    },
    nuxt: {
      'html-has-lang':
        "Impostare app.head.htmlAttrs.lang in nuxt.config.ts, o chiamare useHead({ htmlAttrs: { lang: 'it' } }) in app.vue.",
      'link-name': 'Dare un contenuto al <NuxtLink>, o un aria-label se mostra solo un’icona.',
    },
    astro: {
      'html-has-lang':
        'Impostare lang su <html> nel layout, in src/layouts, e non nella singola pagina.',
      'image-alt':
        'Il componente <Image /> di Astro richiede alt. Descrivere ciò che l’immagine comunica, o usare alt="" se ripete il testo accanto.',
    },
    sveltekit: {
      'html-has-lang': 'Impostare lang su <html> in src/app.html, il modello di tutte le route.',
    },
    remix: {
      'html-has-lang':
        'Impostare lang su <html> nella route principale (app/root.tsx), che genera la struttura del documento.',
    },
  },
  manual: {
    'color-contrast':
      'Aprire la pagina e misurare il testo sullo sfondo con uno strumento per il contrasto. Il testo normale richiede 4,5:1, quello grande o in grassetto 3:1. Controllare anche gli stati hover, focus, visitato, disattivato e placeholder: sono quelli che si dimenticano più spesso.',
    'color-contrast-enhanced':
      'Serve solo se si punta al livello AAA. Il testo normale richiede 7:1, quello grande 4,5:1.',
    'target-size':
      'Misurare l’area cliccabile di pulsanti, link con icona e campi: almeno 24×24 pixel CSS, a meno che siano in una frase o abbiano altrettanto spazio libero intorno. Di solito falliscono le icone isolate in un’intestazione o in un lettore multimediale.',
    'scrollable-region-focusable':
      'Cercare tutto ciò che scorre all’interno della pagina (un blocco di codice, una tabella larga, un lungo elenco) e provare a raggiungerlo solo con il tasto Tab. Se non riceve il focus, da tastiera non si può scorrere.',
    'link-in-text-block':
      'Guardare i link nei paragrafi. Se solo il colore li distingue dal testo circostante, servono una sottolineatura o un contrasto di 3:1 con quel testo.',
    'no-autoplay-audio':
      'Caricare la pagina e ascoltare. Tutto ciò che parte da solo e dura più di tre secondi deve potersi mettere in pausa o fermare, o avere un proprio controllo del volume.',
    'avoid-inline-spacing':
      'Impostare l’interlinea a 1,5 volte, lo spazio tra paragrafi a 2 volte, tra lettere a 0,12 volte e tra parole a 0,16 volte la dimensione del carattere, poi controllare che nulla sia tagliato o sovrapposto. Di solito la causa sono gli stili in linea che fissano gli spazi con !important.',
    'p-as-heading':
      'Cercare paragrafi che sembrano titoli. Un lettore di schermo li legge come testo normale, quindi chi si sposta tra i titoli non li trova.',
    'css-orientation-lock':
      'Ruotare un telefono o un tablet. Il contenuto deve funzionare in verticale e in orizzontale, a meno che uno dei due sia indispensabile, cosa rara al di fuori di giochi e strumenti musicali.',
  },
  reasons: {
    'color-contrast': 'servono i colori visualizzati del testo e dello sfondo',
    'color-contrast-enhanced': 'servono i colori visualizzati del testo e dello sfondo',
    'target-size': 'servono le dimensioni degli elementi; senza layout ogni riquadro è 0×0',
    'scrollable-region-focusable': 'serve l’overflow calcolato',
    'link-in-text-block': 'servono i colori e le decorazioni del testo visualizzati',
    'no-autoplay-audio': 'serve la durata dei contenuti multimediali, che non vengono caricati',
    'avoid-inline-spacing': 'servono le spaziature calcolate dopo tutte le regole CSS',
    'p-as-heading': 'servono la dimensione e lo spessore calcolati del carattere',
    'css-orientation-lock': 'serve la valutazione delle media query CSS',
  },
}

export default it
