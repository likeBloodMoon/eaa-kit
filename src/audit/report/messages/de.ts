import type { ReportMessages } from './index.ts'

const n = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`
const pages = (value: number) => n(value, 'Seite', 'Seiten')
const issues = (value: number) => n(value, 'Verstoß', 'Verstöße')
const elements = (value: number) => n(value, 'Element', 'Elemente')

const de: ReportMessages = {
  lang: 'de',
  title: 'Prüfung der Barrierefreiheit',
  impacts: {
    critical: 'kritisch',
    serious: 'schwerwiegend',
    moderate: 'mittel',
    minor: 'gering',
    unclassified: 'nicht eingestuft',
  },
  verdict: {
    unfinished: 'Nicht abgeschlossen',
    unfinishedDetail: (value) =>
      `${pages(value)} ${value === 1 ? 'konnte' : 'konnten'} nicht geprüft werden, daher gibt es kein Ergebnis.`,
    fail: 'Verstöße gefunden',
    failDetail: (value, level) => `${issues(value)} der Stufe „${level}“ oder höher.`,
    below: 'Keine Verstöße ab der Schwelle',
    belowDetail: (value, level) =>
      `${issues(value)} unterhalb der Stufe „${level}“. Daran scheitert die Prüfung nicht.`,
    partial: 'Keine Verstöße gefunden, aber nicht die ganze Website wurde geprüft',
    partialDetail: (missed, value) =>
      `${missed}. Dieser Bericht beschreibt ${pages(value)}, nicht die Website.`,
    pass: 'Keine Verstöße gefunden',
    passDetail: 'Die automatische Prüfung hat nichts zu melden.',
  },
  missed: {
    unreachable: (value) => `${pages(value)} nicht erreichbar`,
    errored: (value) => `${pages(value)} nicht prüfbar`,
    truncated: 'Prüfung an der Seitengrenze beendet',
  },
  baseline: {
    heading: 'Seit dem Ausgangsstand',
    added: (value, level) =>
      `<strong>${value}</strong> ${value === 1 ? 'neuer Verstoß' : 'neue Verstöße'} der Stufe „${level}“ oder höher, im Ausgangsstand nicht enthalten`,
    accepted: (value) =>
      `<strong>${value}</strong> ${value === 1 ? 'Element, das' : 'Elemente, die'} der Ausgangsstand weiterhin hinnimmt`,
    stale: (value) =>
      `<strong>${value}</strong> ${value === 1 ? 'Eintrag' : 'Einträge'} des Ausgangsstands nicht mehr gefunden: behoben, oder das Element gibt es nicht mehr`,
    expired: (value) =>
      `<strong>${value}</strong> ${value === 1 ? 'Eintrag des Ausgangsstands ist abgelaufen und unterdrückt' : 'Einträge des Ausgangsstands sind abgelaufen und unterdrücken'} nichts mehr`,
  },
  scoreboard: { violations: 'Verstöße', notEvaluated: 'nicht beurteilt' },
  issues: {
    heading: 'Was zu beheben ist',
    distinct: (value) => `${n(value, 'einzelnes Element', 'verschiedene Elemente')} zu beheben.`,
    spread: (value, distinct) =>
      `${issues(value)} auf der ganzen Website, verursacht von ${n(distinct, 'einzigen Element', 'verschiedenen Elementen')}.`,
    fix: 'Lösung.',
    more: (value) => `… und ${n(value, 'weiteres Element', 'weitere Elemente')}`,
    writtenIn: 'Steht in',
    foundOn: (value) => `Gefunden auf ${pages(value)}.`,
    shared: 'Überall identisch, also wahrscheinlich eine gemeinsame Komponente.',
    source: 'Quelle:',
    pages,
  },
  run: {
    heading: 'Die Prüfung',
    directory: 'Verzeichnis',
    baseUrl: 'Basis-URL',
    redirected: 'Weitergeleitet',
    pages: 'Seiten',
    foundVia: 'Seiten gefunden über',
    engine: 'Prüfprogramm',
    browserless: 'jsdom (ohne Browser)',
    threshold: 'Schwelle',
    thresholdValue: (level) => `Verstöße ab „${level}“ lassen die Prüfung scheitern`,
    generated: 'Erstellt',
    reused: 'Übernommen',
    reusedValue: (value) =>
      `${pages(value)} seit der letzten Prüfung unverändert, daher wurde das frühere Ergebnis übernommen`,
    redirectedValue: (from, to, statuses, reason) =>
      `${from} leitet weiter zu ${to} (${statuses}; ${reason}), daher beschreibt dieser Bericht ${to}`,
    redirectReasons: {
      'same-site': 'dieselbe Website unter anderer Adresse',
      flag: 'gefolgt, weil --redirects follow gesetzt war',
      prompt: 'gefolgt, weil es auf Nachfrage bestätigt wurde',
    },
    discovery: {
      directory: 'Dateien im Build-Verzeichnis',
      manifest: 'Seitenliste des Builds und Links',
      sitemap: 'sitemap.xml und Links',
      links: 'Links ab der Startseite',
    },
  },
  notMeasured: {
    heading: 'Was nicht geprüft wurde',
    intro: (value) =>
      `Dieser Bericht umfasst ${pages(value)}. Er beschreibt nicht die ganze Website, und ein Ergebnis ohne Befund gilt nicht für das, was hier aufgeführt ist.`,
    truncated: (value) =>
      `Die Prüfung endete an der Seitengrenze. Über ${pages(value)} hinaus wurde nichts abgerufen. Mit <code>--max-pages</code> lässt sich die Grenze erhöhen.`,
    errored: (value) =>
      `${pages(value)} ${value === 1 ? 'wurde' : 'wurden'} abgerufen, ${value === 1 ? 'konnte' : 'konnten'} aber nicht geprüft werden und ${value === 1 ? 'ist' : 'sind'} in diesem Bericht nirgends mitgezählt.`,
    unreachable: (value) => `${pages(value)} nicht erreichbar:`,
    more: (value) => `… und ${n(value, 'weitere Seite', 'weitere Seiten')}.`,
  },
  summary: {
    heading: 'Zusammenfassung',
    violations: (value, withViolations, total, affected) =>
      `<strong>${issues(value)}</strong> auf ${withViolations} von ${pages(total)}, an ${n(affected, 'Element', 'Elementen')}`,
    failing: (value, level) => `<strong>${value}</strong> der Stufe „${level}“ oder höher`,
    needsReview: (value) =>
      `<strong>${value}</strong> ${value === 1 ? 'Regel muss' : 'Regeln müssen'} von Hand geprüft werden`,
    notEvaluated: (value) =>
      `<strong>${value}</strong> ${value === 1 ? 'Regel konnte' : 'Regeln konnten'} von diesem Prüfprogramm nicht beurteilt werden`,
    accepted: (value) =>
      `<strong>${value}</strong> ${value === 1 ? 'Element wird' : 'Elemente werden'} vom Ausgangsstand hingenommen und ${value === 1 ? 'ist' : 'sind'} oben nicht mitgezählt`,
    passes: (passes, inapplicable) =>
      `<strong>${passes}</strong> Regelergebnisse wurden geprüft und erfüllt, bei <strong>${inapplicable}</strong> gab es auf der Seite nichts zu prüfen. Beide werden getrennt gezählt und nie addiert: Eine Regel, die nichts zu prüfen hatte, ist nicht bestanden, und eine Seite ohne Bilder sagt nichts über Alternativtexte aus.`,
  },
  pages: {
    heading: 'Seiten',
    notAudited: 'Nicht geprüft',
    clean: 'Keine Verstöße.',
    cleanNew: 'Keine neuen Verstöße.',
    needsReview: 'muss von Hand geprüft werden',
    review: 'Das muss ein Mensch entscheiden:',
    accepted: 'Vom Ausgangsstand hingenommen. Weiterhin Verstöße, oben nicht mitgezählt:',
    elements,
    more: (value) => `und ${n(value, 'weiteres Element', 'weitere Elemente')}`,
    noCriterion: 'Keinem Erfolgskriterium zugeordnet',
    passed: (value) => `${value} erfüllt`,
    notApplicable: (value) => `${value} nicht anwendbar`,
    toReview: (value) => `${value} von Hand zu prüfen`,
    notEvaluated: (value) => `${value} nicht beurteilt`,
  },
  notEvaluated: {
    heading: 'Nicht beurteilt',
    intro:
      'Zu diesen Regeln kam das Prüfprogramm zu keinem Ergebnis. Sie werden nie als erfüllt ausgewiesen. Bei jeder steht, was von Hand zu prüfen ist, denn automatische Prüfungen finden nur einen kleineren Teil der Barrieren. Hier liegen die übrigen.',
    onPages: (value) => `auf ${pages(value)}`,
    browser: 'Oder die Prüfung mit <code>--browser</code> wiederholen.',
  },
  coverage: {
    heading: 'Abdeckung von WCAG 2.2 AA',
    intro: (total, manual, evaluated) =>
      `Von den ${total} Erfolgskriterien der Stufen A und AA kann <strong>${manual}</strong> kein automatisches Prüfprogramm beurteilen, dafür braucht es einen Menschen. Diese Prüfung kam bei <strong>${evaluated}</strong> zu einem Ergebnis.`,
    evaluated: (value) => `<strong>${value}</strong> hier beurteilt`,
    notEvaluated: (value) => `<strong>${value}</strong> von diesem Prüfprogramm nicht beurteilt`,
    browserWould: (value) => ` (eine Prüfung im echten Browser würde ${value} davon beantworten)`,
    nothingToCheck: (value) =>
      `<strong>${value}</strong> mit Regeln, die auf dieser Website nichts zu prüfen fanden`,
    noRule: (value) => `<strong>${value}</strong> ohne jede automatische Regel`,
    note: 'Diese vier Zahlen werden getrennt gezählt, nie addiert und nie zu einer Punktzahl verrechnet. Der größte Teil der WCAG lässt sich nicht automatisch prüfen. Ein Prozentwert würde diese Grenze so aussehen lassen, als wäre sie eine Messung dieser Website.',
    criterion: 'Erfolgskriterium',
    level: 'Stufe',
    thisRun: 'Diese Prüfung',
    status: {
      evaluated: 'Beurteilt',
      'not-evaluated': 'Konnte dieses Prüfprogramm nicht beurteilen',
      'nothing-to-check': 'Regeln liefen und fanden auf dieser Website nichts zu prüfen',
      'no-automated-rule': 'Keine automatische Regel vorhanden, ein Mensch muss es prüfen',
    },
    browserAnswers: '(ein echter Browser würde das beantworten)',
  },
  review: {
    recorded: (value) =>
      `Eine Person hat für ${value} der hier nicht beurteilten Kriterien ein Ergebnis festgehalten`,
    notMet: (value) => `${value} davon als nicht erfüllt`,
    notCounted: (value) =>
      n(value, 'weiterer Eintrag wurde nicht gezählt', 'weitere Einträge wurden nicht gezählt'),
    claim: 'Das ist die Angabe einer Person, keine Messung.',
    caveat:
      'eaa-kit kann nicht prüfen, ob solche Angaben stimmen, und gibt sie als das wieder, was sie sind.',
    checked: (by, on, result) =>
      `von Hand geprüft${by === undefined ? '' : ` von ${by}`} (${on}): ${result}`,
    noDate: 'ohne Datum',
    because: (reason) => `, nicht gezählt: ${reason}`,
    ignored: {
      'engine-reached-a-verdict': 'diese Prüfung kam hier selbst zu einem Ergebnis',
      stale: 'älter als das für diese Prüfung festgelegte Höchstalter',
      undated: 'ohne Datum, obwohl ein Höchstalter festgelegt war',
    },
    results: { met: 'erfüllt', 'not-met': 'nicht erfüllt', 'not-applicable': 'nicht anwendbar' },
  },
  footer: {
    generated: (link) =>
      `Erstellt mit ${link}. Automatische Prüfungen finden nur einen kleineren Teil der Barrieren. Sie können nicht beurteilen, ob ein Alternativtext zutrifft, ob eine Seite in ihrer Lesereihenfolge verständlich ist oder ob sich ein Formular mit einem Screenreader tatsächlich ausfüllen lässt.`,
    claim:
      '<strong>Ein Bericht ohne Befund ist keine Konformitätserklärung.</strong> Er besagt, dass dieses Prüfprogramm nichts gefunden hat. Das heißt nicht, dass die Website barrierefrei ist.',
  },
  placeholders: {
    'What this image shows': 'Was dieses Bild zeigt',
    'Where this link goes': 'Wohin dieser Link führt',
    'What this button does': 'Was diese Schaltfläche tut',
    'What this frame contains': 'Was dieser Frame enthält',
  },
  rules: {
    'image-alt': {
      help: 'Bilder brauchen einen Alternativtext',
      why: 'Ein Screenreader liest bei diesem Bild den Dateinamen vor oder überspringt es ganz.',
      fix: 'Einen Alternativtext ergänzen, der sagt, was das Bild vermittelt. Ist es rein dekorativ oder wiederholt es den Text daneben, alt="" setzen, damit es bewusst und nicht zufällig übersprungen wird.',
    },
    'link-name': {
      help: 'Links brauchen einen erkennbaren Text',
      why: 'Ein Screenreader sagt hier nur „Link“. Wohin er führt, erfährt man erst, wenn man ihm folgt.',
      fix: 'Dem Link einen Text geben. Sieht die Gestaltung nur ein Symbol vor, das Symbol behalten und einen visuell versteckten Text oder ein aria-label ergänzen.',
    },
    'button-name': {
      help: 'Schaltflächen brauchen einen erkennbaren Text',
      why: 'Ein Screenreader sagt hier nur „Schaltfläche“. Was sie tut, erfährt man erst, wenn man sie drückt.',
      fix: 'Der Schaltfläche einen Text geben oder ein aria-label, wenn sie nur ein Symbol zeigt.',
    },
    'html-has-lang': {
      help: 'Das Element <html> braucht ein lang-Attribut',
      why: 'Ein Screenreader liest die Seite in seiner voreingestellten Sprache. Deutscher Text klingt dann nach englischen Ausspracheregeln und ist kaum zu verstehen.',
      fix: 'Am Element <html> das Attribut lang auf die Sprache der Seite setzen.',
    },
    'html-lang-valid': {
      help: 'Das lang-Attribut von <html> braucht einen gültigen Wert',
      why: 'Mit einer unbekannten Sprachangabe muss der Screenreader raten, genau wie ganz ohne Angabe.',
      fix: 'Eine gültige Angabe nach BCP 47 verwenden: de, de-AT, en-GB.',
    },
    'document-title': {
      help: 'Dokumente brauchen ein <title>-Element',
      why: 'Den Titel liest ein Screenreader zuerst vor, und er steht im Tab und im Lesezeichen. Ohne ihn ist keine Seite von der anderen zu unterscheiden.',
      fix: 'Im Dokumentkopf ein <title> ergänzen, das zuerst diese Seite und dann die Website nennt.',
    },
    label: {
      help: 'Formularfelder brauchen eine Beschriftung',
      why: 'Ein Screenreader nennt dieses Feld ohne Namen. Was einzutragen ist, bleibt unklar.',
      fix: 'Dem Feld ein <label for="…"> geben oder ein aria-label, wenn keine sichtbare Beschriftung vorgesehen ist. Ein Platzhalter ist keine Beschriftung: Er verschwindet, sobald man tippt.',
    },
    'form-field-multiple-labels': {
      help: 'Formularfelder dürfen nicht mehrere Beschriftungen haben',
      why: 'Screenreader wählen unterschiedlich, welche Beschriftung sie vorlesen. Was man hört, hängt also von der Software ab.',
      fix: 'Eine Beschriftung am Feld lassen und den Rest darin oder in aria-describedby unterbringen.',
    },
    'aria-allowed-attr': {
      help: 'Nur ARIA-Attribute verwenden, die zur Rolle passen',
      why: 'Ein ARIA-Attribut, das zur Rolle nicht passt, wird ignoriert oder ändert ungewollt, wie das Element vorgelesen wird.',
      fix: 'Das Attribut entfernen oder eine Rolle wählen, die es erlaubt.',
    },
    'aria-required-attr': {
      help: 'Vorgeschriebene ARIA-Attribute müssen vorhanden sein',
      why: 'Die Rolle verspricht einen Zustand, der fehlt. Der Screenreader nennt das Bedienelement, sagt aber nicht, ob es angehakt, aufgeklappt oder ausgewählt ist.',
      fix: 'Die für die Rolle vorgeschriebenen Attribute ergänzen und bei jeder Änderung des Zustands mitführen.',
    },
    'aria-valid-attr-value': {
      help: 'ARIA-Attribute brauchen gültige Werte',
      why: 'Verweist aria-labelledby oder aria-describedby auf eine id, die es auf der Seite nicht gibt, bleibt das Element ohne Namen.',
      fix: 'Auf ein vorhandenes Element verweisen oder das Attribut entfernen und das Element direkt beschriften.',
    },
    'aria-hidden-focus': {
      help: 'Mit aria-hidden versteckte Elemente dürfen nicht fokussierbar sein',
      why: 'Das Element ist vor Screenreadern versteckt, mit der Tastatur aber erreichbar. Wer sich mit Tab durch die Seite bewegt, landet auf etwas, das die Software nicht beschreiben kann.',
      fix: 'aria-hidden entfernen, oder das Element deaktivieren und mit tabindex="-1" aus der Tab-Reihenfolge nehmen.',
    },
    'heading-order': {
      help: 'Überschriftenebenen dürfen nur um eins steigen',
      why: 'Wer einen Screenreader nutzt, bewegt sich über Überschriften durch die Seite. Eine übersprungene Ebene wirkt wie ein fehlender Abschnitt.',
      fix: 'Überschriftenebenen einzeln steigern. Ging es nur um die Schriftgröße, die richtige Ebene verwenden und die Größe im CSS setzen.',
    },
    'empty-heading': {
      help: 'Überschriften dürfen nicht leer sein',
      why: 'Sie erscheint in der Überschriftenliste, über die Screenreader-Nutzende navigieren, hat dort aber keinen Text.',
      fix: 'Der Überschrift einen Text geben, oder sie entfernen und das umgebende Element gestalten.',
    },
    'landmark-one-main': {
      help: 'Das Dokument braucht genau einen Hauptbereich',
      why: 'Ohne Hauptbereich gibt es kein „Zum Inhalt springen“. Mit einem Screenreader hört man auf jeder Seite wieder die ganze Navigation.',
      fix: 'Den Seiteninhalt in <main> einschließen, einmal pro Seite.',
    },
    region: {
      help: 'Der gesamte Seiteninhalt sollte in Bereichen (Landmarks) liegen',
      why: 'Inhalt außerhalb eines Bereichs ist über die Bereichsnavigation nicht erreichbar. Man findet ihn nur, wenn man die Seite von oben liest.',
      fix: 'Den Inhalt in <header>, <nav>, <main> oder <footer> einordnen.',
    },
    list: {
      help: '<ul> und <ol> dürfen direkt nur <li> enthalten',
      why: 'Ein Screenreader kündigt „Liste mit N Einträgen“ an, und man kann sie überspringen. Andere Elemente zwischen den <li> machen diese Zählung falsch.',
      fix: 'Jedes direkte Kind von <ul> oder <ol> zu einem <li> machen und alles andere dort hinein verschieben.',
    },
    listitem: {
      help: '<li> muss in <ul> oder <ol> stehen',
      why: 'Ein <li> außerhalb einer Liste wird wie normaler Text vorgelesen. Wer das Layout nicht sieht, erfährt nichts von der Gruppierung.',
      fix: 'Den Eintrag in ein <ul> oder <ol> setzen.',
    },
    'duplicate-id-aria': {
      help: 'In ARIA und Beschriftungen verwendete ids müssen eindeutig sein',
      why: 'ARIA-Verweise treffen das erste Element mit dieser id. Eines der Elemente ist also unbemerkt falsch beschriftet.',
      fix: 'Die ids eindeutig machen. Stammen sie aus einer mehrfach verwendeten Komponente, die id aus einer Eigenschaft oder einem erzeugten Zusatz ableiten.',
    },
    'color-contrast': {
      help: 'Text braucht genügend Kontrast zum Hintergrund',
      why: 'So wenig Kontrast zum Hintergrund macht Text für viele Menschen mit Sehbehinderung unlesbar, und in der Sonne für alle.',
      fix: 'Den Kontrast auf 4,5:1 für Fließtext oder 3:1 für großen oder fetten Text erhöhen. Auch die Zustände Hover, Fokus, besucht, deaktiviert und Platzhalter prüfen, sie werden am häufigsten übersehen.',
    },
    'link-in-text-block': {
      help: 'Links im Text müssen auch ohne Farbe erkennbar sein',
      why: 'Unterscheidet sich ein Link nur durch die Farbe vom Absatz, ist er für alle unsichtbar, die diese Farben nicht unterscheiden können.',
      fix: 'Links in Absätzen unterstreichen, oder ihnen zusätzlich zum Kontrast mit dem Hintergrund einen Kontrast von 3:1 zum umgebenden Text geben.',
    },
    'target-size': {
      help: 'Klickflächen brauchen genügend Größe oder Abstand',
      why: 'Eine so kleine Fläche ist mit zitternder Hand schwer zu treffen, und auf dem Handy für alle.',
      fix: 'Die Klickfläche mindestens 24×24 CSS-Pixel groß machen, mit Innenabstand statt mit einem größeren Symbol.',
    },
    'frame-title': {
      help: 'Frames brauchen einen Titel',
      why: 'Ein Screenreader sagt bei einem Frame ohne Titel nur „Frame“. Was darin ist, erfährt man erst, wenn man ihn betritt.',
      fix: 'Ein title-Attribut ergänzen, das sagt, was der Frame enthält.',
    },
    'meta-viewport': {
      help: 'Zoomen darf nicht gesperrt sein',
      why: 'Ist das Zoomen gesperrt, kann niemand, der größere Schrift braucht, die Seite am Handy lesen.',
      fix: 'user-scalable=no und jedes maximum-scale unter 5 aus dem viewport-Metatag entfernen.',
    },
  },
  frameworkFixes: {
    next: {
      'image-alt':
        'next/image verlangt alt. Ein leeres heißt hier, dass \'\' gesetzt oder ein einfaches <img> verwendet wurde. Einen echten Text angeben, oder alt="" nur dort, wo das Bild den Text daneben wiederholt.',
      'html-has-lang':
        'lang am Element <html> in app/layout.tsx (App Router) oder pages/_document.tsx (Pages Router) setzen. In einer Seitenkomponente erreicht es das Dokument nicht.',
    },
    nuxt: {
      'html-has-lang':
        "app.head.htmlAttrs.lang in nuxt.config.ts setzen, oder in app.vue useHead({ htmlAttrs: { lang: 'de' } }) aufrufen.",
      'link-name':
        'Dem <NuxtLink> einen Inhalt geben, oder ein aria-label, wenn er nur ein Symbol zeigt.',
    },
    astro: {
      'html-has-lang':
        'lang am Element <html> im Layout unter src/layouts setzen, nicht in der einzelnen Seite.',
      'image-alt':
        'Astros <Image /> verlangt alt. Einen Text angeben, der sagt, was das Bild vermittelt, oder alt="", wenn es den Text daneben wiederholt.',
    },
    sveltekit: {
      'html-has-lang':
        'lang am Element <html> in src/app.html setzen, der Vorlage für alle Routen.',
    },
    remix: {
      'html-has-lang':
        'lang am Element <html> in der Root-Route (app/root.tsx) setzen, die das Dokumentgerüst ausgibt.',
    },
  },
  manual: {
    'color-contrast':
      'Die Seite öffnen und Text gegen seinen Hintergrund mit einem Kontrastprüfer messen. Fließtext braucht 4,5:1, großer oder fetter Text 3:1. Auch die Zustände prüfen: Hover, Fokus, besucht, deaktiviert und Platzhalter werden am häufigsten übersehen.',
    'color-contrast-enhanced':
      'Nur nötig, wenn Stufe AAA angestrebt wird. Fließtext braucht 7:1, großer Text 4,5:1.',
    'target-size':
      'Die Klickfläche von Schaltflächen, Symbol-Links und Formularelementen messen: mindestens 24×24 CSS-Pixel, außer sie stehen in einem Satz oder haben so viel freien Platz um sich. Meist scheitert es an reinen Symbolen in Kopfzeilen und Mediaplayern.',
    'scrollable-region-focusable':
      'Alles suchen, was innerhalb der Seite scrollt, etwa Codeblöcke, breite Tabellen oder lange Listen, und versuchen, es nur mit der Tab-Taste zu erreichen. Lässt es sich nicht fokussieren, kann man es mit der Tastatur nicht scrollen.',
    'link-in-text-block':
      'Links in Absätzen ansehen. Unterscheidet sie nur die Farbe vom umgebenden Text, brauchen sie eine Unterstreichung oder einen Kontrast von 3:1 zu diesem Text.',
    'no-autoplay-audio':
      'Die Seite laden und hinhören. Alles, was von selbst länger als drei Sekunden spielt, braucht eine Möglichkeit zum Anhalten oder eine eigene Lautstärkeregelung.',
    'avoid-inline-spacing':
      'Zeilenhöhe auf das 1,5-Fache, Absatzabstand auf das 2-Fache, Zeichenabstand auf das 0,12-Fache und Wortabstand auf das 0,16-Fache der Schriftgröße setzen, dann prüfen, dass nichts abgeschnitten ist oder sich überlappt. Schuld sind meist Inline-Stile, die Abstände mit !important festlegen.',
    'p-as-heading':
      'Nach Absätzen suchen, die wie Überschriften aussehen. Ein Screenreader liest sie als Fließtext, für die Navigation über Überschriften gibt es sie also nicht.',
    'css-orientation-lock':
      'Ein Handy oder Tablet drehen. Der Inhalt sollte im Hoch- und im Querformat funktionieren, außer eines davon ist unverzichtbar. Das ist abgesehen von Spielen und Instrumenten selten.',
  },
  reasons: {
    'color-contrast': 'braucht die dargestellten Farben von Text und Hintergrund',
    'color-contrast-enhanced': 'braucht die dargestellten Farben von Text und Hintergrund',
    'target-size': 'braucht die Größe der Elemente, und ohne Layout ist jede Fläche 0×0',
    'scrollable-region-focusable': 'braucht den berechneten Überlauf',
    'link-in-text-block': 'braucht die dargestellten Farben und Textauszeichnungen',
    'no-autoplay-audio': 'braucht die Länge der Medien, und Medien werden nicht geladen',
    'avoid-inline-spacing': 'braucht die Abstände, wie sie nach allen CSS-Regeln gelten',
    'p-as-heading': 'braucht die berechnete Schriftgröße und Schriftstärke',
    'css-orientation-lock': 'braucht die Auswertung von CSS-Media-Queries',
  },
}

export default de
