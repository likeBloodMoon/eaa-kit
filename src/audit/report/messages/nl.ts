import type { ReportMessages } from './index.ts'

const n = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`
const pages = (value: number) => n(value, 'pagina', 'pagina’s')
const issues = (value: number) => n(value, 'overtreding', 'overtredingen')
const elements = (value: number) => n(value, 'element', 'elementen')

const nl: ReportMessages = {
  lang: 'nl',
  title: 'Toegankelijkheidsonderzoek',
  impacts: {
    critical: 'kritiek',
    serious: 'ernstig',
    moderate: 'matig',
    minor: 'gering',
    unclassified: 'niet ingedeeld',
  },
  verdict: {
    unfinished: 'Niet voltooid',
    unfinishedDetail: (value) =>
      `${pages(value)} ${value === 1 ? 'kon' : 'konden'} niet worden onderzocht, dus er is geen oordeel.`,
    fail: 'Overtredingen gevonden',
    failDetail: (value, level) => `${issues(value)} van niveau ‘${level}’ of hoger.`,
    below: 'Geen overtredingen boven de drempel',
    belowDetail: (value, level) =>
      `${issues(value)} onder niveau ‘${level}’. Het onderzoek wordt daar niet op afgekeurd.`,
    partial: 'Geen overtredingen gevonden, maar niet de hele site is onderzocht',
    partialDetail: (missed, value) =>
      `${missed}. Dit rapport beschrijft ${pages(value)}, niet de site.`,
    pass: 'Geen overtredingen gevonden',
    passDetail: 'De automatische test heeft niets te melden.',
  },
  missed: {
    unreachable: (value) => `${pages(value)} niet bereikbaar`,
    errored: (value) => `${pages(value)} niet te onderzoeken`,
    truncated: 'onderzoek gestopt bij de paginalimiet',
  },
  baseline: {
    heading: 'Sinds de nulmeting',
    added: (value, level) =>
      `<strong>${value}</strong> ${value === 1 ? 'nieuwe overtreding' : 'nieuwe overtredingen'} van niveau ‘${level}’ of hoger, niet in de nulmeting`,
    accepted: (value) =>
      `<strong>${value}</strong> ${value === 1 ? 'element dat' : 'elementen die'} de nulmeting nog accepteert`,
    stale: (value) =>
      `<strong>${value}</strong> ${value === 1 ? 'regel' : 'regels'} uit de nulmeting niet meer gevonden: opgelost, of het element is weg`,
    expired: (value) =>
      `<strong>${value}</strong> ${value === 1 ? 'regel uit de nulmeting is verlopen en onderdrukt' : 'regels uit de nulmeting zijn verlopen en onderdrukken'} niets meer`,
  },
  scoreboard: { violations: 'overtredingen', notEvaluated: 'niet beoordeeld' },
  issues: {
    heading: 'Wat er moet worden opgelost',
    distinct: (value) =>
      `${n(value, 'afzonderlijk element', 'verschillende elementen')} op te lossen.`,
    spread: (value, distinct) =>
      `${issues(value)} op de hele site, afkomstig van ${n(distinct, 'enkel element', 'verschillende elementen')}.`,
    fix: 'Oplossing.',
    more: (value) => `… en nog ${elements(value)}`,
    writtenIn: 'Staat in',
    foundOn: (value) => `Gevonden op ${pages(value)}.`,
    shared: 'Overal identiek, dus waarschijnlijk één gedeeld component.',
    source: 'Bron:',
    pages,
  },
  run: {
    heading: 'Het onderzoek',
    directory: 'Map',
    baseUrl: 'Basis-URL',
    redirected: 'Doorgestuurd',
    pages: 'Pagina’s',
    foundVia: 'Pagina’s gevonden via',
    engine: 'Testprogramma',
    browserless: 'jsdom (zonder browser)',
    threshold: 'Drempel',
    thresholdValue: (level) => `afgekeurd vanaf niveau ‘${level}’`,
    generated: 'Gemaakt op',
    reused: 'Hergebruikt',
    reusedValue: (value) =>
      `${pages(value)} ongewijzigd sinds het vorige onderzoek, dus het eerdere resultaat is hergebruikt`,
    redirectedValue: (from, to, statuses, reason) =>
      `${from} stuurt door naar ${to} (${statuses}; ${reason}), dus dit rapport gaat over ${to}`,
    redirectReasons: {
      'same-site': 'dezelfde site op een ander adres',
      flag: 'gevolgd omdat --redirects follow was ingesteld',
      prompt: 'gevolgd omdat het na een vraag is goedgekeurd',
    },
    discovery: {
      directory: 'bestanden in de buildmap',
      manifest: 'de paginalijst van de build en links',
      sitemap: 'sitemap.xml en links',
      links: 'links vanaf de startpagina',
    },
  },
  notMeasured: {
    heading: 'Wat niet is onderzocht',
    intro: (value) =>
      `Dit rapport gaat over ${pages(value)}. Het beschrijft niet de hele site, en een resultaat zonder bevindingen geldt niet voor wat hieronder staat.`,
    truncated: (value) =>
      `Het onderzoek stopte bij de paginalimiet: na ${pages(value)} is niets meer opgehaald. Verhoog <code>--max-pages</code> om verder te gaan.`,
    errored: (value) =>
      `${pages(value)} ${value === 1 ? 'is wel opgehaald maar kon niet worden onderzocht, en telt' : 'zijn wel opgehaald maar konden niet worden onderzocht, en tellen'} nergens in dit rapport mee.`,
    unreachable: (value) => `${pages(value)} niet bereikbaar:`,
    more: (value) => `… en nog ${pages(value)}.`,
  },
  summary: {
    heading: 'Samenvatting',
    violations: (value, withViolations, total, affected) =>
      `<strong>${issues(value)}</strong> op ${withViolations} van ${pages(total)}, bij ${elements(affected)}`,
    failing: (value, level) => `<strong>${value}</strong> van niveau ‘${level}’ of hoger`,
    needsReview: (value) =>
      `<strong>${value}</strong> ${value === 1 ? 'regel moet' : 'regels moeten'} met de hand worden gecontroleerd`,
    notEvaluated: (value) =>
      `<strong>${value}</strong> ${value === 1 ? 'regel is' : 'regels zijn'} niet beoordeeld door dit testprogramma`,
    accepted: (value) =>
      `<strong>${value}</strong> ${value === 1 ? 'element wordt door de nulmeting geaccepteerd en is' : 'elementen worden door de nulmeting geaccepteerd en zijn'} hierboven niet meegeteld`,
    passes: (passes, inapplicable) =>
      `<strong>${passes}</strong> regelresultaten zijn gecontroleerd en in orde, en bij <strong>${inapplicable}</strong> was er op de pagina niets te controleren. Die twee worden apart geteld en nooit opgeteld: een regel die niets te controleren had, is niet geslaagd, en een pagina zonder afbeeldingen zegt niets over tekstalternatieven.`,
  },
  pages: {
    heading: 'Pagina’s',
    notAudited: 'Niet onderzocht',
    clean: 'Geen overtredingen.',
    cleanNew: 'Geen nieuwe overtredingen.',
    needsReview: 'moet met de hand worden gecontroleerd',
    review: 'Hierover moet een mens beslissen:',
    accepted: 'Geaccepteerd door de nulmeting. Nog steeds overtredingen, hierboven niet meegeteld:',
    elements,
    more: (value) => `en nog ${elements(value)}`,
    noCriterion: 'Niet gekoppeld aan een succescriterium',
    passed: (value) => `${value} in orde`,
    notApplicable: (value) => `${value} niet van toepassing`,
    toReview: (value) => `${value} te controleren`,
    notEvaluated: (value) => `${value} niet beoordeeld`,
  },
  notEvaluated: {
    heading: 'Niet beoordeeld',
    intro:
      'Over deze regels kwam het testprogramma niet tot een oordeel. Ze worden nooit als geslaagd vermeld. Bij elke regel staat wat er met de hand moet worden gecontroleerd, want automatische tests vinden maar een minderheid van de drempels. De rest zit hier.',
    onPages: (value) => `op ${pages(value)}`,
    browser: 'Of voer het onderzoek opnieuw uit met <code>--browser</code>.',
  },
  coverage: {
    heading: 'Dekking van WCAG 2.2 AA',
    intro: (total, manual, evaluated) =>
      `Van de ${total} succescriteria op niveau A en AA kan geen enkel testprogramma er <strong>${manual}</strong> beoordelen: daar is een mens voor nodig. Dit onderzoek kwam bij <strong>${evaluated}</strong> tot een oordeel.`,
    evaluated: (value) => `<strong>${value}</strong> hier beoordeeld`,
    notEvaluated: (value) => `<strong>${value}</strong> niet beoordeeld door dit testprogramma`,
    browserWould: (value) => ` (een onderzoek in een echte browser zou er ${value} beantwoorden)`,
    nothingToCheck: (value) =>
      `<strong>${value}</strong> met regels die op deze site niets te controleren vonden`,
    noRule: (value) => `<strong>${value}</strong> zonder automatische regel`,
    note: 'Deze vier worden apart geteld, nooit opgeteld en nooit omgerekend naar een score. Het grootste deel van WCAG is niet automatisch te testen, en een percentage zou die beperking laten lijken op een meting van deze site.',
    criterion: 'Succescriterium',
    level: 'Niveau',
    thisRun: 'Dit onderzoek',
    status: {
      evaluated: 'Beoordeeld',
      'not-evaluated': 'Dit testprogramma kon het niet beoordelen',
      'nothing-to-check': 'De regels vonden op deze site niets te controleren',
      'no-automated-rule': 'Er is geen automatische regel, een mens moet het controleren',
    },
    browserAnswers: '(een echte browser zou dit beantwoorden)',
  },
  review: {
    recorded: (value) =>
      `Een persoon heeft voor ${value} van de hier niet beoordeelde criteria een resultaat vastgelegd`,
    notMet: (value) => `waarvan ${value} als niet voldaan`,
    notCounted: (value) =>
      n(value, 'andere regel is niet meegeteld', 'andere regels zijn niet meegeteld'),
    claim: 'Dit is een verklaring van een persoon, geen meting.',
    caveat:
      'eaa-kit kan niet nagaan of zulke verklaringen kloppen en geeft ze weer als wat ze zijn.',
    checked: (by, on, result) =>
      `met de hand gecontroleerd${by === undefined ? '' : ` door ${by}`} (${on}): ${result}`,
    noDate: 'zonder datum',
    because: (reason) => `, niet meegeteld: ${reason}`,
    ignored: {
      'engine-reached-a-verdict': 'dit onderzoek kwam hier zelf tot een oordeel',
      stale: 'ouder dan de maximale leeftijd voor dit onderzoek',
      undated: 'zonder datum, terwijl een maximale leeftijd was ingesteld',
    },
    results: { met: 'voldaan', 'not-met': 'niet voldaan', 'not-applicable': 'niet van toepassing' },
  },
  footer: {
    generated: (link) =>
      `Gemaakt met ${link}. Automatische tests vinden maar een minderheid van de drempels. Ze kunnen niet beoordelen of een tekstalternatief klopt, of een pagina in de leesvolgorde te begrijpen is, of een formulier echt met een schermlezer in te vullen is.`,
    claim:
      '<strong>Een rapport zonder bevindingen is geen verklaring van conformiteit.</strong> Het betekent dat dit testprogramma niets heeft gevonden, niet dat de site toegankelijk is.',
  },
  placeholders: {
    'lang="de-AT"': 'lang="nl"',
    'lang="de"': 'lang="nl"',
    'What this image shows': 'Wat deze afbeelding laat zien',
    'Where this link goes': 'Waar deze link naartoe gaat',
    'What this button does': 'Wat deze knop doet',
    'What this frame contains': 'Wat er in dit frame staat',
  },
  rules: {
    'image-alt': {
      help: 'Afbeeldingen moeten een tekstalternatief hebben',
      why: 'Een schermlezer leest bij deze afbeelding de bestandsnaam voor, of slaat haar helemaal over.',
      fix: 'Voeg een alt-tekst toe die beschrijft wat de afbeelding overbrengt. Is ze decoratief of herhaalt ze de tekst ernaast, gebruik dan alt="", zodat ze bewust en niet per ongeluk wordt overgeslagen.',
    },
    'link-name': {
      help: 'Links moeten herkenbare tekst hebben',
      why: 'Een schermlezer zegt hier alleen ‘link’. Waar die naartoe gaat, weet je pas als je hem volgt.',
      fix: 'Geef de link tekst. Vraagt het ontwerp om alleen een pictogram, houd dat dan en voeg een visueel verborgen tekst of een aria-label toe.',
    },
    'button-name': {
      help: 'Knoppen moeten herkenbare tekst hebben',
      why: 'Een schermlezer zegt hier alleen ‘knop’. Wat die doet, weet je pas als je erop drukt.',
      fix: 'Geef de knop tekst, of een aria-label als er alleen een pictogram op staat.',
    },
    'html-has-lang': {
      help: 'Het element <html> moet een lang-attribuut hebben',
      why: 'Een schermlezer leest de pagina voor in zijn standaardtaal. Nederlandse tekst klinkt dan met Engelse uitspraakregels en is nauwelijks te verstaan.',
      fix: 'Zet het attribuut lang op <html> op de taal van de pagina.',
    },
    'html-lang-valid': {
      help: 'Het lang-attribuut van <html> moet een geldige waarde hebben',
      why: 'Bij een onbekende taalcode moet de schermlezer gokken, net als zonder taalcode.',
      fix: 'Gebruik een geldige BCP 47-code: nl, nl-BE, en-GB.',
    },
    'document-title': {
      help: 'Een document moet een <title> hebben',
      why: 'De titel is het eerste wat een schermlezer voorleest, en staat in het tabblad en de bladwijzer. Zonder titel is geen pagina van de andere te onderscheiden.',
      fix: 'Voeg een <title> toe in de head van het document, met eerst de naam van de pagina en dan die van de site.',
    },
    label: {
      help: 'Formuliervelden moeten een label hebben',
      why: 'Een schermlezer leest dit veld zonder naam voor. Wat je moet invullen, blijft onduidelijk.',
      fix: 'Geef het veld een <label for="…">, of een aria-label als er geen zichtbaar label in het ontwerp zit. Een placeholder is geen label: die verdwijnt zodra je typt.',
    },
    'form-field-multiple-labels': {
      help: 'Een formulierveld mag niet meer dan één label hebben',
      why: 'Schermlezers kiezen verschillend welk label ze voorlezen. Wat je hoort, hangt dus af van de software.',
      fix: 'Laat één label op het veld staan en zet de rest daarin, of in aria-describedby.',
    },
    'aria-allowed-attr': {
      help: 'ARIA-attributen moeten bij de rol passen',
      why: 'Een ARIA-attribuut dat niet bij de rol past, wordt genegeerd of verandert ongewild hoe het element wordt voorgelezen.',
      fix: 'Verwijder het attribuut, of kies een rol die het toestaat.',
    },
    'aria-required-attr': {
      help: 'Verplichte ARIA-attributen moeten aanwezig zijn',
      why: 'De rol belooft een toestand die ontbreekt. De schermlezer noemt het element zonder te zeggen of het is aangevinkt, uitgeklapt of geselecteerd.',
      fix: 'Voeg de attributen toe die de rol vereist, en werk ze bij als de toestand verandert.',
    },
    'aria-valid-attr-value': {
      help: 'ARIA-attributen moeten geldige waarden hebben',
      why: 'Verwijst aria-labelledby of aria-describedby naar een id die niet op de pagina staat, dan heeft het element geen naam.',
      fix: 'Verwijs naar een bestaand element, of verwijder het attribuut en geef het element zelf een label.',
    },
    'aria-hidden-focus': {
      help: 'Met aria-hidden verborgen elementen mogen geen focus krijgen',
      why: 'Het element is verborgen voor schermlezers maar bereikbaar met het toetsenbord. Wie met Tab door de pagina gaat, komt op iets wat de software niet kan beschrijven.',
      fix: 'Verwijder aria-hidden, of haal het element uit de tabvolgorde met tabindex="-1" en door het uit te schakelen.',
    },
    'heading-order': {
      help: 'Kopniveaus mogen maar met één tegelijk oplopen',
      why: 'Met een schermlezer navigeer je via koppen. Een overgeslagen niveau lijkt op een ontbrekend onderdeel.',
      fix: 'Laat kopniveaus per stap oplopen. Ging het om de lettergrootte, houd dan het juiste niveau en regel de grootte in CSS.',
    },
    'empty-heading': {
      help: 'Koppen mogen niet leeg zijn',
      why: 'De kop staat in de koppenlijst waarmee je met een schermlezer navigeert, maar er valt niets te lezen.',
      fix: 'Geef de kop tekst, of verwijder hem en geef het omliggende element de opmaak.',
    },
    'landmark-one-main': {
      help: 'Het document moet één hoofdgebied hebben',
      why: 'Zonder hoofdgebied kun je niet ‘naar de inhoud springen’. Met een schermlezer hoor je op elke pagina opnieuw de hele navigatie.',
      fix: 'Zet de inhoud van de pagina in <main>, één keer per pagina.',
    },
    region: {
      help: 'Alle inhoud van de pagina moet in herkenningspunten (landmarks) staan',
      why: 'Inhoud buiten zo’n gebied is niet te bereiken via die navigatie. Je vindt haar alleen door de pagina van boven af te lezen.',
      fix: 'Zet de inhoud in <header>, <nav>, <main> of <footer>.',
    },
    list: {
      help: '<ul> en <ol> mogen direct alleen <li> bevatten',
      why: 'Een schermlezer meldt ‘lijst met N items’ en laat je die overslaan. Andere elementen tussen de <li>’s maken die telling onjuist.',
      fix: 'Maak van elk direct kind van <ul> of <ol> een <li>, en zet al het andere daarin.',
    },
    listitem: {
      help: 'Een <li> moet in een <ul> of <ol> staan',
      why: 'Een <li> buiten een lijst wordt als gewone tekst voorgelezen. Wie de opmaak niet ziet, merkt niets van de groepering.',
      fix: 'Zet het item in een <ul> of <ol>.',
    },
    'duplicate-id-aria': {
      help: 'Id’s die ARIA en labels gebruiken, moeten uniek zijn',
      why: 'Een ARIA-verwijzing neemt het eerste element met die id. Een van de elementen heeft dus ongemerkt het verkeerde label.',
      fix: 'Maak de id’s uniek. Komen ze uit een component dat vaker voorkomt, leid de id dan af van een eigenschap of een gegenereerd achtervoegsel.',
    },
    'color-contrast': {
      help: 'Tekst moet genoeg contrast met de achtergrond hebben',
      why: 'Tekst met zo weinig contrast is voor veel slechtziende mensen onleesbaar, en in de zon voor iedereen.',
      fix: 'Verhoog het contrast naar 4,5:1 voor gewone tekst, of 3:1 voor grote of vette tekst. Controleer ook hover, focus, bezocht, uitgeschakeld en placeholder: die worden het vaakst vergeten.',
    },
    'link-in-text-block': {
      help: 'Links in tekst moeten ook zonder kleur herkenbaar zijn',
      why: 'Verschilt een link alleen in kleur van de alinea, dan is hij onzichtbaar voor wie die kleuren niet kan onderscheiden.',
      fix: 'Onderstreep links in alinea’s, of geef ze naast het contrast met de achtergrond een contrast van 3:1 met de omringende tekst.',
    },
    'target-size': {
      help: 'Klikgebieden moeten groot genoeg zijn of genoeg ruimte hebben',
      why: 'Zo’n klein doel is moeilijk te raken als je hand trilt, en op een telefoon voor iedereen.',
      fix: 'Maak het klikgebied minstens 24×24 CSS-pixels, met binnenruimte in plaats van een groter pictogram.',
    },
    'frame-title': {
      help: 'Frames moeten een titel hebben',
      why: 'Een schermlezer zegt bij een frame zonder titel alleen ‘frame’. Wat erin staat, weet je pas als je het opent.',
      fix: 'Voeg een title-attribuut toe dat zegt wat er in het frame staat.',
    },
    'meta-viewport': {
      help: 'Inzoomen mag niet geblokkeerd zijn',
      why: 'Als inzoomen is geblokkeerd, kan wie grotere tekst nodig heeft de pagina op een telefoon niet lezen.',
      fix: 'Haal user-scalable=no en elke maximum-scale onder 5 uit de viewport-metatag.',
    },
  },
  frameworkFixes: {
    next: {
      'image-alt':
        'next/image vereist alt. Een lege waarde betekent hier dat \'\' is ingesteld of dat een gewone <img> is gebruikt. Geef een echte tekst, of alt="" alleen als de afbeelding de tekst ernaast herhaalt.',
      'html-has-lang':
        'Zet lang op <html> in app/layout.tsx (App Router) of pages/_document.tsx (Pages Router). Vanuit een paginacomponent bereikt het het document niet.',
    },
    nuxt: {
      'html-has-lang':
        "Stel app.head.htmlAttrs.lang in in nuxt.config.ts, of roep useHead({ htmlAttrs: { lang: 'nl' } }) aan in app.vue.",
      'link-name':
        'Geef de <NuxtLink> inhoud, of een aria-label als er alleen een pictogram in staat.',
    },
    astro: {
      'html-has-lang': 'Zet lang op <html> in je layout onder src/layouts, niet per pagina.',
      'image-alt':
        'De <Image /> van Astro vereist alt. Beschrijf wat de afbeelding overbrengt, of gebruik alt="" als ze de tekst ernaast herhaalt.',
    },
    sveltekit: {
      'html-has-lang': 'Zet lang op <html> in src/app.html, het sjabloon voor alle routes.',
    },
    remix: {
      'html-has-lang':
        'Zet lang op <html> in de rootroute (app/root.tsx), die de structuur van het document weergeeft.',
    },
  },
  manual: {
    'color-contrast':
      'Open de pagina en meet de tekst tegen haar achtergrond met een contrastchecker. Gewone tekst heeft 4,5:1 nodig, grote of vette tekst 3:1. Controleer ook hover, focus, bezocht, uitgeschakeld en placeholder: die worden het vaakst vergeten.',
    'color-contrast-enhanced':
      'Alleen nodig als je niveau AAA nastreeft. Gewone tekst heeft 7:1 nodig, grote tekst 4,5:1.',
    'target-size':
      'Meet het klikgebied van knoppen, pictogramlinks en formuliervelden: minstens 24×24 CSS-pixels, tenzij ze in een zin staan of zoveel vrije ruimte om zich heen hebben. Meestal gaat het mis bij losse pictogrammen in een kop of mediaspeler.',
    'scrollable-region-focusable':
      'Zoek alles wat binnen de pagina scrolt (een codeblok, een brede tabel, een lange lijst) en probeer het met alleen de Tab-toets te bereiken. Krijgt het geen focus, dan kun je er met het toetsenbord niet doorheen scrollen.',
    'link-in-text-block':
      'Bekijk links in alinea’s. Verschillen ze alleen in kleur van de omringende tekst, dan hebben ze een onderstreping nodig, of een contrast van 3:1 met die tekst.',
    'no-autoplay-audio':
      'Laad de pagina en luister. Alles wat vanzelf langer dan drie seconden speelt, moet te pauzeren of te stoppen zijn, of een eigen volumeregeling hebben.',
    'avoid-inline-spacing':
      'Zet de regelhoogte op 1,5 keer, de alinea-afstand op 2 keer, de letterafstand op 0,12 keer en de woordafstand op 0,16 keer de lettergrootte, en controleer dat niets wordt afgekapt of overlapt. Inline stijlen die afstanden met !important vastleggen, zijn meestal de oorzaak.',
    'p-as-heading':
      'Zoek naar alinea’s die eruitzien als koppen. Een schermlezer leest ze als gewone tekst, dus wie via koppen navigeert, vindt ze niet.',
    'css-orientation-lock':
      'Draai een telefoon of tablet. De inhoud moet staand en liggend werken, tenzij één stand onmisbaar is. Dat is buiten spellen en instrumenten zeldzaam.',
  },
  reasons: {
    'color-contrast': 'heeft de weergegeven kleuren van tekst en achtergrond nodig',
    'color-contrast-enhanced': 'heeft de weergegeven kleuren van tekst en achtergrond nodig',
    'target-size': 'heeft de afmetingen van elementen nodig, en zonder layout is alles 0×0',
    'scrollable-region-focusable': 'heeft de berekende overloop nodig',
    'link-in-text-block': 'heeft de weergegeven kleuren en tekstopmaak nodig',
    'no-autoplay-audio': 'heeft de duur van media nodig, en media worden niet geladen',
    'avoid-inline-spacing': 'heeft de afstanden nodig zoals ze na alle CSS-regels gelden',
    'p-as-heading': 'heeft de berekende lettergrootte en letterdikte nodig',
    'css-orientation-lock': 'heeft de verwerking van CSS-mediaquery’s nodig',
  },
}

export default nl
