import type { ReportMessages } from './index.ts'

const n = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`
const pages = (value: number) => n(value, 'página', 'páginas')
const issues = (value: number) => n(value, 'incumplimiento', 'incumplimientos')
const elements = (value: number) => n(value, 'elemento', 'elementos')

const es: ReportMessages = {
  lang: 'es',
  title: 'Auditoría de accesibilidad',
  impacts: {
    critical: 'crítico',
    serious: 'grave',
    moderate: 'moderado',
    minor: 'leve',
    unclassified: 'sin clasificar',
  },
  verdict: {
    unfinished: 'Auditoría sin terminar',
    unfinishedDetail: (value) =>
      `${pages(value)} no se ${value === 1 ? 'pudo' : 'pudieron'} auditar, así que no hay un resultado.`,
    fail: 'Se han encontrado incumplimientos',
    failDetail: (value, level) => `${issues(value)} de nivel «${level}» o superior.`,
    below: 'Ningún incumplimiento por encima del umbral',
    belowDetail: (value, level) =>
      `${issues(value)} por debajo del nivel «${level}», que no ${value === 1 ? 'hace' : 'hacen'} fallar la auditoría.`,
    partial: 'No se han encontrado incumplimientos, pero no se ha auditado todo el sitio',
    partialDetail: (missed, value) =>
      `${missed}. Este informe describe ${pages(value)}, no el sitio entero.`,
    pass: 'No se han encontrado incumplimientos',
    passDetail: 'Las pruebas automáticas no tienen nada que señalar.',
  },
  missed: {
    unreachable: (value) => n(value, 'página inaccesible', 'páginas inaccesibles'),
    errored: (value) => n(value, 'página sin auditar', 'páginas sin auditar'),
    truncated: 'auditoría detenida en el límite de páginas',
  },
  baseline: {
    heading: 'Desde el estado de referencia',
    added: (value, level) =>
      `<strong>${value}</strong> ${value === 1 ? 'incumplimiento nuevo' : 'incumplimientos nuevos'} de nivel «${level}» o superior, que no ${value === 1 ? 'figura' : 'figuran'} en el estado de referencia`,
    accepted: (value) =>
      `<strong>${value}</strong> ${value === 1 ? 'elemento' : 'elementos'} que el estado de referencia sigue aceptando`,
    stale: (value) =>
      `<strong>${value}</strong> ${value === 1 ? 'entrada' : 'entradas'} del estado de referencia que ya no se ${value === 1 ? 'encuentra' : 'encuentran'}: el problema está corregido o el elemento ya no existe`,
    expired: (value) =>
      `<strong>${value}</strong> ${value === 1 ? 'entrada' : 'entradas'} del estado de referencia ${value === 1 ? 'ha caducado y ya no oculta' : 'han caducado y ya no ocultan'} nada`,
  },
  scoreboard: { violations: 'incumplimientos', notEvaluated: 'sin evaluar' },
  issues: {
    heading: 'Qué hay que corregir',
    distinct: (value) => `${n(value, 'elemento distinto', 'elementos distintos')} por corregir.`,
    spread: (value, distinct) =>
      `${issues(value)} en todo el sitio, causados por ${n(distinct, 'solo elemento', 'elementos distintos')}.`,
    fix: 'Solución.',
    more: (value) => `… y ${n(value, 'elemento más', 'elementos más')}`,
    writtenIn: 'Escrito en',
    foundOn: (value) => `Encontrado en ${pages(value)}.`,
    shared: 'Idéntico en todas: probablemente un solo componente compartido.',
    source: 'Origen:',
    pages,
  },
  run: {
    heading: 'La auditoría',
    directory: 'Carpeta',
    baseUrl: 'URL base',
    redirected: 'Redirección',
    pages: 'Páginas',
    foundVia: 'Páginas encontradas mediante',
    engine: 'Motor',
    browserless: 'jsdom (sin navegador)',
    threshold: 'Umbral',
    thresholdValue: (level) => `falla a partir del nivel «${level}»`,
    generated: 'Generado',
    reused: 'Reutilizado',
    reusedValue: (value) =>
      `${pages(value)} sin cambios desde la última auditoría, así que se ha reutilizado el resultado anterior`,
    redirectedValue: (from, to, statuses, reason) =>
      `${from} redirige a ${to} (${statuses}; ${reason}), así que este informe trata de ${to}`,
    redirectReasons: {
      'same-site': 'el mismo sitio en otra dirección',
      flag: 'seguida porque se indicó --redirects follow',
      prompt: 'seguida porque se aceptó al preguntar',
    },
    discovery: {
      directory: 'archivos de la carpeta de compilación',
      manifest: 'la lista de páginas de la compilación y los enlaces',
      sitemap: 'sitemap.xml y los enlaces',
      links: 'los enlaces desde la página de entrada',
    },
  },
  notMeasured: {
    heading: 'Lo que esta auditoría no ha medido',
    intro: (value) =>
      `Este informe abarca ${pages(value)}. No describe todo el sitio, y un resultado sin problemas no vale para lo que se enumera aquí.`,
    truncated: (value) =>
      `La auditoría se detuvo en su límite de páginas: más allá de ${pages(value)} no se descargó nada. Aumente <code>--max-pages</code> para llegar más lejos.`,
    errored: (value) =>
      `${pages(value)} se ${value === 1 ? 'descargó pero no se pudo auditar, y no se cuenta' : 'descargaron pero no se pudieron auditar, y no se cuentan'} en ninguna parte de este informe.`,
    unreachable: (value) => `${n(value, 'página inaccesible', 'páginas inaccesibles')}:`,
    more: (value) => `… y ${n(value, 'página más', 'páginas más')}.`,
  },
  summary: {
    heading: 'Resumen',
    violations: (value, withViolations, total, affected) =>
      `<strong>${issues(value)}</strong> en ${withViolations} de ${pages(total)}, en ${elements(affected)}`,
    failing: (value, level) => `<strong>${value}</strong> de nivel «${level}» o superior`,
    needsReview: (value) =>
      `<strong>${value}</strong> ${value === 1 ? 'regla requiere' : 'reglas requieren'} una revisión manual`,
    notEvaluated: (value) =>
      `<strong>${value}</strong> ${value === 1 ? 'regla no evaluada' : 'reglas no evaluadas'} por este motor`,
    accepted: (value) =>
      `<strong>${value}</strong> ${value === 1 ? 'elemento aceptado' : 'elementos aceptados'} por el estado de referencia, sin contar arriba`,
    passes: (passes, inapplicable) =>
      `<strong>${passes}</strong> resultados de reglas se comprobaron y se cumplen, y <strong>${inapplicable}</strong> no encontraron nada que comprobar en la página. Se cuentan por separado y nunca se suman: una regla sin nada que comprobar no es una regla cumplida, y una página sin imágenes no demuestra nada sobre los textos alternativos.`,
  },
  pages: {
    heading: 'Páginas',
    notAudited: 'Sin auditar',
    clean: 'Ningún incumplimiento.',
    cleanNew: 'Ningún incumplimiento nuevo.',
    needsReview: 'requiere una revisión manual',
    review: 'Esto debe decidirlo una persona:',
    accepted:
      'Aceptados por el estado de referencia. Siguen siendo incumplimientos y no se cuentan arriba:',
    elements,
    more: (value) => `y ${n(value, 'elemento más', 'elementos más')}`,
    noCriterion: 'Sin criterio de conformidad asociado',
    passed: (value) => n(value, 'cumplida', 'cumplidas'),
    notApplicable: (value) => n(value, 'no aplicable', 'no aplicables'),
    toReview: (value) => `${value} por revisar`,
    notEvaluated: (value) => `${value} sin evaluar`,
  },
  notEvaluated: {
    heading: 'Sin evaluar',
    intro:
      'Este motor no llegó a ninguna conclusión sobre estas reglas. Nunca se presentan como cumplidas. En cada una se indica qué comprobar a mano, porque las pruebas automáticas solo encuentran una minoría de las barreras y las demás están aquí.',
    onPages: (value) => `en ${pages(value)}`,
    browser: 'O repita la auditoría con <code>--browser</code>.',
  },
  coverage: {
    heading: 'Cobertura de WCAG 2.2 AA',
    intro: (total, manual, evaluated) =>
      `De los ${total} criterios de conformidad de los niveles A y AA, <strong>${manual}</strong> no los puede comprobar ningún motor automático y necesitan a una persona. Esta auditoría llegó a una conclusión en <strong>${evaluated}</strong>.`,
    evaluated: (value) => `<strong>${value}</strong> evaluados aquí`,
    notEvaluated: (value) => `<strong>${value}</strong> sin evaluar por este motor`,
    browserWould: (value) =>
      ` (una auditoría en un navegador real respondería a ${value} de ellos)`,
    nothingToCheck: (value) =>
      `<strong>${value}</strong> con reglas que no encontraron nada que comprobar en este sitio`,
    noRule: (value) => `<strong>${value}</strong> sin ninguna regla automática`,
    note: 'Estos cuatro números se cuentan por separado, nunca se suman ni se convierten en una nota. La mayor parte de las WCAG no se puede automatizar, y un porcentaje haría pasar ese límite por una medición de este sitio.',
    criterion: 'Criterio de conformidad',
    level: 'Nivel',
    thisRun: 'Esta auditoría',
    status: {
      evaluated: 'Evaluado',
      'not-evaluated': 'Este motor no pudo evaluarlo',
      'nothing-to-check': 'Las reglas no encontraron nada que comprobar en este sitio',
      'no-automated-rule': 'No hay ninguna regla automática; debe comprobarlo una persona',
    },
    browserAnswers: '(un navegador real lo respondería)',
  },
  review: {
    recorded: (value) =>
      `Una persona registró un resultado para ${value} de los criterios que esta auditoría no alcanzó`,
    notMet: (value) => `${value} de ellos como no ${value === 1 ? 'cumplido' : 'cumplidos'}`,
    notCounted: (value) =>
      n(value, 'entrada más no se ha contado', 'entradas más no se han contado'),
    claim: 'Es la declaración de una persona, no una medición.',
    caveat:
      'eaa-kit no puede comprobar que esas declaraciones sean ciertas; las recoge como lo que son.',
    checked: (by, on, result) =>
      `comprobado a mano${by === undefined ? '' : ` por ${by}`} (${on}): ${result}`,
    noDate: 'sin fecha',
    because: (reason) => `, sin contar: ${reason}`,
    ignored: {
      'engine-reached-a-verdict': 'esta auditoría llegó aquí a su propia conclusión',
      stale: 'más antiguo que la antigüedad máxima fijada para esta auditoría',
      undated: 'sin fecha, y se había fijado una antigüedad máxima',
    },
    results: { met: 'cumplido', 'not-met': 'no cumplido', 'not-applicable': 'no aplicable' },
  },
  footer: {
    generated: (link) =>
      `Generado con ${link}. Las pruebas automáticas solo encuentran una minoría de las barreras: no pueden juzgar si un texto alternativo es correcto, si una página se entiende en su orden de lectura ni si un formulario se puede rellenar de verdad con un lector de pantalla.`,
    claim:
      '<strong>Un informe sin problemas no es una declaración de conformidad.</strong> Significa que este motor no encontró nada, y eso no es lo mismo que un sitio accesible.',
  },
  placeholders: {
    'lang="de-AT"': 'lang="es"',
    'lang="de"': 'lang="es"',
    'What this image shows': 'Lo que muestra esta imagen',
    'Where this link goes': 'Adónde lleva este enlace',
    'What this button does': 'Lo que hace este botón',
    'What this frame contains': 'Lo que contiene este marco',
  },
  rules: {
    'image-alt': {
      help: 'Las imágenes deben tener un texto alternativo',
      why: 'Un lector de pantalla anuncia esta imagen por su nombre de archivo, o la omite por completo.',
      fix: 'Añada un texto alternativo que describa lo que transmite la imagen. Si es decorativa o repite el texto contiguo, use alt="" para que se omita a propósito y no por accidente.',
    },
    'link-name': {
      help: 'Los enlaces deben tener un texto reconocible',
      why: 'Un lector de pantalla solo dice «enlace»: no hay forma de saber adónde lleva sin seguirlo.',
      fix: 'Dé un texto al enlace. Si el diseño solo prevé un icono, consérvelo y añada un texto oculto visualmente o un aria-label.',
    },
    'button-name': {
      help: 'Los botones deben tener un texto reconocible',
      why: 'Un lector de pantalla solo dice «botón»: no hay forma de saber qué hace sin pulsarlo.',
      fix: 'Dé un texto al botón, o un aria-label si solo muestra un icono.',
    },
    'html-has-lang': {
      help: 'El elemento <html> debe tener un atributo lang',
      why: 'Un lector de pantalla lee la página en su idioma predeterminado: un texto en español leído con pronunciación inglesa apenas se entiende.',
      fix: 'Indique el idioma de la página en el atributo lang de <html>.',
    },
    'html-lang-valid': {
      help: 'El atributo lang de <html> debe tener un valor válido',
      why: 'Con un código de idioma desconocido, el lector de pantalla tiene que adivinar, igual que si no hubiera ninguno.',
      fix: 'Use un código BCP 47 válido: es, es-ES, en-GB.',
    },
    'document-title': {
      help: 'El documento debe tener un elemento <title>',
      why: 'El título es lo primero que anuncia un lector de pantalla y lo que muestran la pestaña y el marcador. Sin él, todas las páginas del sitio parecen iguales.',
      fix: 'Añada un <title> en la cabecera del documento, con el nombre de la página antes que el del sitio.',
    },
    label: {
      help: 'Los campos de formulario deben tener una etiqueta',
      why: 'Un lector de pantalla anuncia este campo sin nombre: no hay forma de saber qué escribir.',
      fix: 'Dé al campo un <label for="…">, o un aria-label si el diseño no tiene etiqueta visible. Un placeholder no es una etiqueta: desaparece en cuanto se escribe.',
    },
    'form-field-multiple-labels': {
      help: 'Un campo de formulario no debe tener varias etiquetas',
      why: 'Los lectores de pantalla no coinciden en qué etiqueta anunciar: lo que se oye depende del programa.',
      fix: 'Deje una sola etiqueta e incluya el resto en ella o en aria-describedby.',
    },
    'aria-allowed-attr': {
      help: 'Los atributos ARIA deben estar permitidos para el rol',
      why: 'Un atributo ARIA que el rol no permite se ignora o, peor, cambia cómo se anuncia el elemento sin que nadie lo quisiera.',
      fix: 'Quite el atributo, o elija un rol que lo permita.',
    },
    'aria-required-attr': {
      help: 'Los atributos ARIA obligatorios deben estar presentes',
      why: 'El rol promete un estado que falta: el lector de pantalla anuncia el control sin decir si está marcado, desplegado o seleccionado.',
      fix: 'Añada los atributos que exige el rol y actualícelos cuando cambie el estado.',
    },
    'aria-valid-attr-value': {
      help: 'Los atributos ARIA deben tener valores válidos',
      why: 'Un aria-labelledby o aria-describedby que apunta a un id que no está en la página deja el elemento sin nombre.',
      fix: 'Haga que apunte a un elemento que exista, o quite el atributo y etiquete el elemento directamente.',
    },
    'aria-hidden-focus': {
      help: 'Un elemento oculto con aria-hidden no debe recibir el foco',
      why: 'El elemento está oculto para los lectores de pantalla pero se alcanza con el teclado: al recorrer la página con Tab se llega a algo que el programa no puede describir.',
      fix: 'Quite aria-hidden, o saque el elemento del orden de tabulación con tabindex="-1" y desactivando el control.',
    },
    'heading-order': {
      help: 'Los niveles de encabezado solo deben subir de uno en uno',
      why: 'Con un lector de pantalla se navega por los encabezados. Un nivel saltado parece una sección que falta.',
      fix: 'Suba los niveles de uno en uno. Si el salto era por el tamaño, mantenga el nivel correcto y ajuste el tamaño en CSS.',
    },
    'empty-heading': {
      help: 'Los encabezados no deben estar vacíos',
      why: 'Aparece en la lista de encabezados con la que se navega usando un lector de pantalla, sin nada que leer.',
      fix: 'Dé un texto al encabezado, o quítelo y dé estilo al elemento que lo rodea.',
    },
    'landmark-one-main': {
      help: 'El documento debe tener una región principal',
      why: 'Sin región principal no se puede «saltar al contenido»: con un lector de pantalla se vuelve a oír toda la navegación en cada página.',
      fix: 'Ponga el contenido de la página dentro de <main>, una vez por página.',
    },
    region: {
      help: 'Todo el contenido de la página debe estar en regiones',
      why: 'El contenido fuera de una región no se alcanza al navegar por regiones: solo se encuentra leyendo la página desde arriba.',
      fix: 'Ponga el contenido dentro de <header>, <nav>, <main> o <footer>.',
    },
    list: {
      help: '<ul> y <ol> solo deben contener directamente <li>',
      why: 'Un lector de pantalla anuncia «lista de N elementos» y permite saltársela. Cualquier otra cosa entre los <li> estropea esa cuenta.',
      fix: 'Convierta cada hijo directo de <ul> u <ol> en un <li>, y mueva lo demás dentro de uno.',
    },
    listitem: {
      help: 'Un <li> debe estar dentro de un <ul> o un <ol>',
      why: 'Un <li> fuera de una lista se anuncia como texto normal: quien no ve el diseño no sabe que hay un grupo.',
      fix: 'Ponga el elemento dentro de un <ul> o un <ol>.',
    },
    'duplicate-id-aria': {
      help: 'Los id que usan ARIA y las etiquetas deben ser únicos',
      why: 'Una referencia ARIA toma el primer elemento que coincide, así que uno de ellos queda mal etiquetado sin que nada lo indique.',
      fix: 'Haga que los id sean únicos. Si vienen de un componente que aparece varias veces, forme el id con una propiedad o un sufijo generado.',
    },
    'color-contrast': {
      help: 'El texto debe tener suficiente contraste con su fondo',
      why: 'Un texto tan parecido a su fondo es ilegible para muchas personas con baja visión, y para cualquiera a pleno sol.',
      fix: 'Suba el contraste a 4,5:1 para el texto normal, o 3:1 para texto grande o en negrita. Compruebe también los estados hover, foco, visitado, desactivado y placeholder: son los que más se olvidan.',
    },
    'link-in-text-block': {
      help: 'Los enlaces dentro de un texto deben distinguirse sin depender del color',
      why: 'Un enlace que solo se distingue del párrafo por el color es invisible para quien no diferencia esos colores.',
      fix: 'Subraye los enlaces dentro de los párrafos, o deles un contraste de 3:1 con el texto que los rodea además del contraste con el fondo.',
    },
    'target-size': {
      help: 'Las zonas pulsables deben ser lo bastante grandes o estar separadas',
      why: 'Una zona tan pequeña es difícil de acertar para quien tiene temblor, y para cualquiera en un teléfono.',
      fix: 'Haga que la zona pulsable mida al menos 24×24 píxeles CSS, con relleno en lugar de un icono más grande.',
    },
    'frame-title': {
      help: 'Los marcos deben tener un título',
      why: 'Un lector de pantalla solo dice «marco»: no hay forma de saber qué contiene sin entrar en él.',
      fix: 'Añada un atributo title que diga qué contiene el marco.',
    },
    'meta-viewport': {
      help: 'El zoom no debe estar bloqueado',
      why: 'Si se bloquea el zoom, quien necesita un texto más grande no puede leer la página en un teléfono.',
      fix: 'Quite user-scalable=no y cualquier maximum-scale inferior a 5 de la etiqueta meta viewport.',
    },
  },
  frameworkFixes: {
    next: {
      'image-alt':
        'next/image exige alt: si aquí está vacío, es que se puso \'\' o se usó un <img> normal. Dele un texto de verdad, o alt="" solo si la imagen repite el texto contiguo.',
      'html-has-lang':
        'Ponga lang en <html> en app/layout.tsx (App Router) o pages/_document.tsx (Pages Router). Desde un componente de página no llega al documento.',
    },
    nuxt: {
      'html-has-lang':
        "Defina app.head.htmlAttrs.lang en nuxt.config.ts, o llame a useHead({ htmlAttrs: { lang: 'es' } }) en app.vue.",
      'link-name': 'Dé contenido al <NuxtLink>, o un aria-label si solo muestra un icono.',
    },
    astro: {
      'html-has-lang':
        'Ponga lang en <html> en su layout, dentro de src/layouts, y no en cada página.',
      'image-alt':
        'El componente <Image /> de Astro exige alt. Describa lo que transmite la imagen, o use alt="" si repite el texto contiguo.',
    },
    sveltekit: {
      'html-has-lang': 'Ponga lang en <html> en src/app.html, la plantilla de todas las rutas.',
    },
    remix: {
      'html-has-lang':
        'Ponga lang en <html> en la ruta raíz (app/root.tsx), que genera la estructura del documento.',
    },
  },
  manual: {
    'color-contrast':
      'Abra la página y mida el texto sobre su fondo con un comprobador de contraste. El texto normal necesita 4,5:1 y el grande o en negrita 3:1. Compruebe también los estados hover, foco, visitado, desactivado y placeholder: son los que más se olvidan.',
    'color-contrast-enhanced':
      'Solo es necesario si aspira al nivel AAA. El texto normal necesita 7:1 y el grande 4,5:1.',
    'target-size':
      'Mida la zona pulsable de los botones, los enlaces con icono y los controles de formulario: al menos 24×24 píxeles CSS, salvo que estén dentro de una frase o tengan ese espacio libre alrededor. Suelen fallar los iconos sueltos de una cabecera o un reproductor.',
    'scrollable-region-focusable':
      'Busque todo lo que se desplace dentro de la página (un bloque de código, una tabla ancha, una lista larga) e intente llegar a ello solo con la tecla Tab. Si no recibe el foco, no se puede desplazar con el teclado.',
    'link-in-text-block':
      'Mire los enlaces dentro de los párrafos. Si solo el color los distingue del texto que los rodea, necesitan un subrayado o un contraste de 3:1 con ese texto.',
    'no-autoplay-audio':
      'Cargue la página y escuche. Todo lo que suene solo durante más de tres segundos necesita un control para pausarlo o detenerlo, o un volumen propio.',
    'avoid-inline-spacing':
      'Ponga el interlineado a 1,5 veces, el espacio entre párrafos a 2 veces, entre letras a 0,12 veces y entre palabras a 0,16 veces el tamaño de la letra, y compruebe que nada se corta ni se superpone. Lo suelen romper los estilos en línea que fijan espacios con !important.',
    'p-as-heading':
      'Busque párrafos con aspecto de encabezado. Un lector de pantalla los lee como texto normal, así que quien navega por encabezados no los encuentra.',
    'css-orientation-lock':
      'Gire un teléfono o una tableta. El contenido debe funcionar en vertical y en horizontal, salvo que una de las dos sea imprescindible, algo raro fuera de juegos e instrumentos.',
  },
  reasons: {
    'color-contrast': 'necesita los colores mostrados del texto y del fondo',
    'color-contrast-enhanced': 'necesita los colores mostrados del texto y del fondo',
    'target-size': 'necesita el tamaño de los elementos; sin maquetación todo mide 0×0',
    'scrollable-region-focusable': 'necesita el desbordamiento calculado',
    'link-in-text-block': 'necesita los colores y la decoración del texto mostrados',
    'no-autoplay-audio': 'necesita la duración de los medios, que nunca se cargan',
    'avoid-inline-spacing': 'necesita los espacios calculados tras aplicar todo el CSS',
    'p-as-heading': 'necesita el tamaño y el grosor calculados de la letra',
    'css-orientation-lock': 'necesita evaluar las media queries de CSS',
  },
}

export default es
