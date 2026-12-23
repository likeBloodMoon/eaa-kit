import type { ReportMessages } from './index.ts'

// French counts 0 as singular.
const n = (value: number, one: string, many: string) => `${value} ${value < 2 ? one : many}`
const pages = (value: number) => n(value, 'page', 'pages')
const issues = (value: number) => n(value, 'non-conformité', 'non-conformités')
const elements = (value: number) => n(value, 'élément', 'éléments')

const fr: ReportMessages = {
  lang: 'fr',
  title: 'Audit d’accessibilité',
  impacts: {
    critical: 'critique',
    serious: 'grave',
    moderate: 'modéré',
    minor: 'mineur',
    unclassified: 'non classé',
  },
  verdict: {
    unfinished: 'Audit incomplet',
    unfinishedDetail: (value) =>
      `${pages(value)} ${value < 2 ? 'n’a pas pu être auditée' : 'n’ont pas pu être auditées'} : cet audit n’aboutit donc à aucun résultat.`,
    fail: 'Non-conformités trouvées',
    failDetail: (value, level) => `${issues(value)} de niveau « ${level} » ou supérieur.`,
    below: 'Aucune non-conformité au-dessus du seuil',
    belowDetail: (value, level) =>
      `${issues(value)} sous le niveau « ${level} », qui ne ${value < 2 ? 'fait' : 'font'} pas échouer l’audit.`,
    partial: 'Aucune non-conformité trouvée, mais le site n’a pas été entièrement audité',
    partialDetail: (missed, value) =>
      `${missed}. Ce rapport décrit ${pages(value)}, pas le site entier.`,
    pass: 'Aucune non-conformité trouvée',
    passDetail: 'Les tests automatiques n’ont rien à signaler.',
  },
  missed: {
    unreachable: (value) => `${n(value, 'page inaccessible', 'pages inaccessibles')}`,
    errored: (value) => `${n(value, 'page non auditée', 'pages non auditées')}`,
    truncated: 'audit arrêté à la limite de pages',
  },
  baseline: {
    heading: 'Depuis l’état de référence',
    added: (value, level) =>
      `<strong>${value}</strong> ${value < 2 ? 'nouvelle non-conformité' : 'nouvelles non-conformités'} de niveau « ${level} » ou supérieur, ${value < 2 ? 'absente' : 'absentes'} de l’état de référence`,
    accepted: (value) =>
      `<strong>${value}</strong> ${value < 2 ? 'élément encore toléré' : 'éléments encore tolérés'} par l’état de référence`,
    stale: (value) =>
      `<strong>${value}</strong> ${value < 2 ? 'entrée' : 'entrées'} de l’état de référence ${value < 2 ? 'introuvable' : 'introuvables'} : problème corrigé ou élément disparu`,
    expired: (value) =>
      `<strong>${value}</strong> ${value < 2 ? 'entrée' : 'entrées'} de l’état de référence ${value < 2 ? 'a expiré et ne masque' : 'ont expiré et ne masquent'} plus rien`,
  },
  scoreboard: { violations: 'non-conformité', notEvaluated: 'non évalué' },
  issues: {
    heading: 'Ce qu’il faut corriger',
    distinct: (value) => `${n(value, 'élément distinct', 'éléments distincts')} à corriger.`,
    spread: (value, distinct) =>
      `${issues(value)} sur l’ensemble du site, dues à ${n(distinct, 'élément distinct', 'éléments distincts')}.`,
    fix: 'Correction.',
    more: (value) => `… et ${n(value, 'autre élément', 'autres éléments')}`,
    writtenIn: 'Écrit dans',
    foundOn: (value) => `Trouvé sur ${pages(value)}.`,
    shared: 'Identique sur chacune : sans doute un seul composant partagé.',
    source: 'Source :',
    pages,
  },
  run: {
    heading: 'L’audit',
    directory: 'Dossier',
    baseUrl: 'URL de base',
    redirected: 'Redirection',
    pages: 'Pages',
    foundVia: 'Pages trouvées via',
    engine: 'Moteur',
    browserless: 'jsdom (sans navigateur)',
    threshold: 'Seuil',
    thresholdValue: (level) => `l’audit échoue à partir du niveau « ${level} »`,
    generated: 'Généré le',
    reused: 'Repris',
    reusedValue: (value) =>
      `${n(value, 'page inchangée', 'pages inchangées')} depuis le dernier audit, dont le résultat a été repris`,
    redirectedValue: (from, to, statuses, reason) =>
      `${from} redirige vers ${to} (${statuses} ; ${reason}) : ce rapport porte donc sur ${to}`,
    redirectReasons: {
      'same-site': 'le même site à une autre adresse',
      flag: 'suivie parce que --redirects follow était défini',
      prompt: 'suivie parce qu’elle a été acceptée sur demande',
    },
    discovery: {
      directory: 'les fichiers du dossier de build',
      manifest: 'la liste de pages du build et les liens',
      sitemap: 'sitemap.xml et les liens',
      links: 'les liens depuis la page d’entrée',
    },
  },
  notMeasured: {
    heading: 'Ce que cet audit n’a pas mesuré',
    intro: (value) =>
      `Ce rapport couvre ${pages(value)}. Il ne décrit pas le site entier, et un résultat sans problème ne vaut pas pour ce qui est listé ici.`,
    truncated: (value) =>
      `L’audit s’est arrêté à sa limite de pages : au-delà de ${pages(value)}, rien n’a été récupéré. Augmentez <code>--max-pages</code> pour aller plus loin.`,
    errored: (value) =>
      `${pages(value)} ${value < 2 ? 'a été récupérée mais n’a pas pu être auditée, et n’est comptée' : 'ont été récupérées mais n’ont pas pu être auditées, et ne sont comptées'} nulle part dans ce rapport.`,
    unreachable: (value) => `${n(value, 'page inaccessible', 'pages inaccessibles')} :`,
    more: (value) => `… et ${n(value, 'autre page', 'autres pages')}.`,
  },
  summary: {
    heading: 'Résumé',
    violations: (value, withViolations, total, affected) =>
      `<strong>${issues(value)}</strong> sur ${withViolations} de ${pages(total)}, pour ${elements(affected)}`,
    failing: (value, level) => `<strong>${value}</strong> de niveau « ${level} » ou supérieur`,
    needsReview: (value) =>
      `<strong>${value}</strong> ${value < 2 ? 'règle demande' : 'règles demandent'} une vérification manuelle`,
    notEvaluated: (value) =>
      `<strong>${value}</strong> ${value < 2 ? 'règle non évaluée' : 'règles non évaluées'} par ce moteur`,
    accepted: (value) =>
      `<strong>${value}</strong> ${value < 2 ? 'élément toléré' : 'éléments tolérés'} par l’état de référence, non ${value < 2 ? 'compté' : 'comptés'} ci-dessus`,
    passes: (passes, inapplicable) =>
      `<strong>${passes}</strong> résultats de règles ont été vérifiés et sont conformes, et <strong>${inapplicable}</strong> n’ont rien trouvé à vérifier sur la page. Ces deux nombres sont comptés à part et jamais additionnés : une règle qui n’avait rien à vérifier n’est pas une règle respectée, et une page sans image ne prouve rien sur les textes alternatifs.`,
  },
  pages: {
    heading: 'Pages',
    notAudited: 'Non auditée',
    clean: 'Aucune non-conformité.',
    cleanNew: 'Aucune nouvelle non-conformité.',
    needsReview: 'demande une vérification manuelle',
    review: 'C’est à une personne d’en décider :',
    accepted:
      'Toléré par l’état de référence. Ce sont toujours des non-conformités, non comptées ci-dessus :',
    elements,
    more: (value) => `et ${n(value, 'autre élément', 'autres éléments')}`,
    noCriterion: 'Aucun critère de succès associé',
    passed: (value) => n(value, 'conforme', 'conformes'),
    notApplicable: (value) => n(value, 'non applicable', 'non applicables'),
    toReview: (value) => `${value} à vérifier`,
    notEvaluated: (value) => n(value, 'non évaluée', 'non évaluées'),
  },
  notEvaluated: {
    heading: 'Non évalué',
    intro:
      'Ce moteur n’a rendu aucun verdict sur ces règles. Elles ne sont jamais présentées comme respectées. Pour chacune est indiqué ce qu’il faut vérifier à la main : les tests automatiques ne trouvent qu’une minorité des obstacles, et c’est ici que se trouvent les autres.',
    onPages: (value) => `sur ${pages(value)}`,
    browser: 'Ou relancez l’audit avec <code>--browser</code>.',
  },
  coverage: {
    heading: 'Couverture des WCAG 2.2 AA',
    intro: (total, manual, evaluated) =>
      `Sur les ${total} critères de succès des niveaux A et AA, <strong>${manual}</strong> ne peuvent être vérifiés par aucun moteur automatique et demandent une personne. Cet audit a rendu un verdict sur <strong>${evaluated}</strong>.`,
    evaluated: (value) => `<strong>${value}</strong> évalués ici`,
    notEvaluated: (value) => `<strong>${value}</strong> non évalués par ce moteur`,
    browserWould: (value) =>
      ` (un audit dans un vrai navigateur répondrait à ${value} d’entre eux)`,
    nothingToCheck: (value) =>
      `<strong>${value}</strong> dont les règles n’ont rien trouvé à vérifier sur ce site`,
    noRule: (value) => `<strong>${value}</strong> sans aucune règle automatique`,
    note: 'Ces quatre nombres sont comptés séparément, jamais additionnés ni convertis en note. La plus grande partie des WCAG ne peut pas être automatisée, et un pourcentage ferait passer cette limite des tests automatiques pour une mesure de ce site.',
    criterion: 'Critère de succès',
    level: 'Niveau',
    thisRun: 'Cet audit',
    status: {
      evaluated: 'Évalué',
      'not-evaluated': 'Ce moteur n’a pas pu l’évaluer',
      'nothing-to-check': 'Les règles n’ont rien trouvé à vérifier sur ce site',
      'no-automated-rule': 'Aucune règle automatique ; une personne doit le vérifier',
    },
    browserAnswers: '(un vrai navigateur y répondrait)',
  },
  review: {
    recorded: (value) =>
      `Une personne a consigné un résultat pour ${value} des critères que cet audit n’a pas atteints`,
    notMet: (value) => `dont ${value} comme non ${value < 2 ? 'respecté' : 'respectés'}`,
    notCounted: (value) =>
      n(value, 'autre entrée n’a pas été comptée', 'autres entrées n’ont pas été comptées'),
    claim: 'C’est la déclaration d’une personne, pas une mesure.',
    caveat:
      'eaa-kit ne peut pas vérifier que ces déclarations sont vraies ; il les rapporte pour ce qu’elles sont.',
    checked: (by, on, result) =>
      `vérifié à la main${by === undefined ? '' : ` par ${by}`} (${on}) : ${result}`,
    noDate: 'sans date',
    because: (reason) => `, non compté : ${reason}`,
    ignored: {
      'engine-reached-a-verdict': 'cet audit a rendu ici son propre verdict',
      stale: 'plus ancien que l’âge maximal fixé pour cet audit',
      undated: 'sans date, alors qu’un âge maximal était fixé',
    },
    results: { met: 'respecté', 'not-met': 'non respecté', 'not-applicable': 'non applicable' },
  },
  footer: {
    generated: (link) =>
      `Généré avec ${link}. Les tests automatiques ne trouvent qu’une minorité des obstacles : ils ne peuvent pas juger si un texte alternatif est exact, si une page se comprend dans son ordre de lecture, ni si un formulaire peut réellement être rempli avec un lecteur d’écran.`,
    claim:
      '<strong>Un rapport sans problème n’est pas une déclaration de conformité.</strong> Il signifie que ce moteur n’a rien trouvé, ce qui ne veut pas dire que le site est accessible.',
  },
  placeholders: {
    'lang="de-AT"': 'lang="fr"',
    'lang="de"': 'lang="fr"',
    'What this image shows': 'Ce que montre cette image',
    'Where this link goes': 'Où mène ce lien',
    'What this button does': 'Ce que fait ce bouton',
    'What this frame contains': 'Ce que contient ce cadre',
  },
  rules: {
    'image-alt': {
      help: 'Les images doivent avoir un texte alternatif',
      why: 'Un lecteur d’écran annonce cette image par son nom de fichier, ou l’ignore complètement.',
      fix: 'Ajoutez un texte alternatif qui décrit ce que l’image transmet. Si elle est décorative ou répète le texte voisin, utilisez alt="" pour qu’elle soit ignorée volontairement et non par accident.',
    },
    'link-name': {
      help: 'Les liens doivent avoir un texte explicite',
      why: 'Un lecteur d’écran annonce seulement « lien » : impossible de savoir où il mène sans le suivre.',
      fix: 'Donnez un texte au lien. Si la maquette ne prévoit qu’une icône, gardez-la et ajoutez un texte masqué visuellement ou un aria-label.',
    },
    'button-name': {
      help: 'Les boutons doivent avoir un texte explicite',
      why: 'Un lecteur d’écran annonce seulement « bouton » : impossible de savoir ce qu’il fait sans l’activer.',
      fix: 'Donnez un texte au bouton, ou un aria-label s’il n’affiche qu’une icône.',
    },
    'html-has-lang': {
      help: 'L’élément <html> doit avoir un attribut lang',
      why: 'Un lecteur d’écran lit la page dans sa langue par défaut : un texte français lu avec la prononciation anglaise est presque incompréhensible.',
      fix: 'Indiquez la langue de la page dans l’attribut lang de <html>.',
    },
    'html-lang-valid': {
      help: 'L’attribut lang de <html> doit avoir une valeur valide',
      why: 'Avec un code de langue inconnu, le lecteur d’écran doit deviner, comme s’il n’y en avait pas.',
      fix: 'Utilisez un code BCP 47 valide : fr, fr-BE, en-GB.',
    },
    'document-title': {
      help: 'Le document doit avoir un élément <title>',
      why: 'Le titre est la première chose qu’un lecteur d’écran annonce, et ce qu’affichent l’onglet et le favori. Sans lui, toutes les pages du site se confondent.',
      fix: 'Ajoutez un <title> dans l’en-tête du document, avec le nom de la page avant celui du site.',
    },
    label: {
      help: 'Les champs de formulaire doivent avoir une étiquette',
      why: 'Un lecteur d’écran annonce ce champ sans nom : impossible de savoir quoi y saisir.',
      fix: 'Donnez au champ un <label for="…">, ou un aria-label si aucune étiquette visible n’est prévue. Un placeholder n’est pas une étiquette : il disparaît dès qu’on saisit.',
    },
    'form-field-multiple-labels': {
      help: 'Un champ de formulaire ne doit pas avoir plusieurs étiquettes',
      why: 'Les lecteurs d’écran n’annoncent pas tous la même étiquette : ce qu’on entend dépend du logiciel.',
      fix: 'Gardez une seule étiquette et placez le reste dedans, ou dans aria-describedby.',
    },
    'aria-allowed-attr': {
      help: 'Les attributs ARIA doivent être autorisés pour le rôle',
      why: 'Un attribut ARIA que le rôle n’autorise pas est ignoré ou, pire, change l’annonce de l’élément sans que personne ne l’ait voulu.',
      fix: 'Retirez l’attribut, ou choisissez un rôle qui l’autorise.',
    },
    'aria-required-attr': {
      help: 'Les attributs ARIA obligatoires doivent être présents',
      why: 'Le rôle promet un état qui manque : le lecteur d’écran annonce le contrôle sans dire s’il est coché, déplié ou sélectionné.',
      fix: 'Ajoutez les attributs exigés par le rôle et mettez-les à jour à chaque changement d’état.',
    },
    'aria-valid-attr-value': {
      help: 'Les attributs ARIA doivent avoir des valeurs valides',
      why: 'Un aria-labelledby ou aria-describedby qui vise un id absent de la page laisse l’élément sans nom.',
      fix: 'Faites-le pointer vers un élément existant, ou retirez l’attribut et nommez l’élément directement.',
    },
    'aria-hidden-focus': {
      help: 'Un élément masqué par aria-hidden ne doit pas recevoir le focus',
      why: 'L’élément est masqué aux lecteurs d’écran mais reste accessible au clavier : en parcourant la page avec Tab, on arrive sur quelque chose que le logiciel ne peut pas décrire.',
      fix: 'Retirez aria-hidden, ou sortez l’élément de l’ordre de tabulation avec tabindex="-1" et en désactivant le contrôle.',
    },
    'heading-order': {
      help: 'Les niveaux de titre ne doivent augmenter que d’un à la fois',
      why: 'Les titres servent à naviguer avec un lecteur d’écran. Un niveau sauté donne l’impression qu’une section manque.',
      fix: 'Augmentez les niveaux un par un. Si le saut servait à la taille du texte, gardez le bon niveau et réglez la taille en CSS.',
    },
    'empty-heading': {
      help: 'Les titres ne doivent pas être vides',
      why: 'Il apparaît dans la liste de titres utilisée pour naviguer avec un lecteur d’écran, sans rien à lire.',
      fix: 'Donnez un texte au titre, ou supprimez-le et mettez en forme l’élément qui l’entoure.',
    },
    'landmark-one-main': {
      help: 'Le document doit avoir une zone de contenu principal',
      why: 'Sans zone principale, impossible d’« aller au contenu » : avec un lecteur d’écran, on réentend toute la navigation à chaque page.',
      fix: 'Placez le contenu de la page dans <main>, une fois par page.',
    },
    region: {
      help: 'Tout le contenu de la page doit être dans des zones repères',
      why: 'Un contenu hors zone est inaccessible par la navigation entre zones : on ne le trouve qu’en lisant la page depuis le haut.',
      fix: 'Placez le contenu dans <header>, <nav>, <main> ou <footer>.',
    },
    list: {
      help: '<ul> et <ol> ne doivent contenir directement que des <li>',
      why: 'Un lecteur d’écran annonce « liste de N éléments » et permet de la passer. Tout autre élément entre les <li> fausse ce compte.',
      fix: 'Faites de chaque enfant direct de <ul> ou <ol> un <li>, et déplacez le reste à l’intérieur de l’un d’eux.',
    },
    listitem: {
      help: 'Un <li> doit être dans un <ul> ou un <ol>',
      why: 'Un <li> hors d’une liste est annoncé comme du texte ordinaire : le regroupement que montre la mise en page n’existe pas pour qui ne la voit pas.',
      fix: 'Placez l’élément dans un <ul> ou un <ol>.',
    },
    'duplicate-id-aria': {
      help: 'Les id utilisés par ARIA et les étiquettes doivent être uniques',
      why: 'Une référence ARIA prend le premier élément qui correspond : l’un d’eux est donc mal nommé sans que rien ne le signale.',
      fix: 'Rendez les id uniques. S’ils viennent d’un composant affiché plusieurs fois, construisez l’id à partir d’une propriété ou d’un suffixe généré.',
    },
    'color-contrast': {
      help: 'Le texte doit être assez contrasté avec son fond',
      why: 'Un texte si proche de son fond est illisible pour beaucoup de personnes malvoyantes, et pour tout le monde en plein soleil.',
      fix: 'Portez le contraste à 4,5:1 pour le texte courant, ou 3:1 pour un texte grand ou gras. Vérifiez aussi les états survol, focus, visité, désactivé et placeholder : ce sont les plus souvent oubliés.',
    },
    'link-in-text-block': {
      help: 'Les liens dans un texte doivent se distinguer autrement que par la couleur',
      why: 'Un lien que seule la couleur distingue du paragraphe est invisible pour qui ne différencie pas ces couleurs.',
      fix: 'Soulignez les liens dans les paragraphes, ou donnez-leur un contraste de 3:1 avec le texte voisin en plus du contraste avec le fond.',
    },
    'target-size': {
      help: 'Les zones cliquables doivent être assez grandes ou assez espacées',
      why: 'Une cible si petite est difficile à atteindre pour une personne qui tremble, et pour tout le monde sur un téléphone.',
      fix: 'Donnez à la zone cliquable au moins 24×24 pixels CSS, avec de l’espace intérieur plutôt qu’une icône plus grande.',
    },
    'frame-title': {
      help: 'Les cadres doivent avoir un titre',
      why: 'Un lecteur d’écran annonce seulement « cadre » : impossible de savoir ce qu’il contient sans y entrer.',
      fix: 'Ajoutez un attribut title qui dit ce que contient le cadre.',
    },
    'meta-viewport': {
      help: 'Le zoom ne doit pas être bloqué',
      why: 'Si le zoom est bloqué, les personnes qui ont besoin d’un texte plus grand ne peuvent pas lire la page sur un téléphone.',
      fix: 'Retirez user-scalable=no et tout maximum-scale inférieur à 5 de la balise meta viewport.',
    },
  },
  frameworkFixes: {
    next: {
      'image-alt':
        'next/image exige alt : s’il est vide ici, c’est qu’il vaut \'\' ou qu’un simple <img> a été utilisé. Donnez-lui un vrai texte, ou alt="" seulement si l’image répète le texte voisin.',
      'html-has-lang':
        'Définissez lang sur <html> dans app/layout.tsx (App Router) ou pages/_document.tsx (Pages Router). Dans un composant de page, il n’atteint pas le document.',
    },
    nuxt: {
      'html-has-lang':
        "Définissez app.head.htmlAttrs.lang dans nuxt.config.ts, ou appelez useHead({ htmlAttrs: { lang: 'fr' } }) dans app.vue.",
      'link-name': 'Donnez un contenu au <NuxtLink>, ou un aria-label s’il n’affiche qu’une icône.',
    },
    astro: {
      'html-has-lang':
        'Définissez lang sur <html> dans votre layout, sous src/layouts, et non dans chaque page.',
      'image-alt':
        'Le composant <Image /> d’Astro exige alt. Décrivez ce que l’image transmet, ou mettez alt="" si elle répète le texte voisin.',
    },
    sveltekit: {
      'html-has-lang':
        'Définissez lang sur <html> dans src/app.html, le modèle utilisé pour toutes les routes.',
    },
    remix: {
      'html-has-lang':
        'Définissez lang sur <html> dans la route racine (app/root.tsx), qui affiche la structure du document.',
    },
  },
  manual: {
    'color-contrast':
      'Ouvrez la page et mesurez le texte sur son fond avec un outil de contraste. Le texte courant demande 4,5:1, un texte grand ou gras 3:1. Vérifiez aussi les états survol, focus, visité, désactivé et placeholder : ce sont les plus souvent oubliés.',
    'color-contrast-enhanced':
      'Nécessaire seulement si vous visez le niveau AAA. Le texte courant demande 7:1, un grand texte 4,5:1.',
    'target-size':
      'Mesurez la zone cliquable des boutons, des liens-icônes et des champs : au moins 24×24 pixels CSS, sauf s’ils sont dans une phrase ou entourés d’autant d’espace libre. Le problème vient surtout des icônes seules dans un en-tête ou un lecteur multimédia.',
    'scrollable-region-focusable':
      'Cherchez tout ce qui défile dans la page (bloc de code, tableau large, longue liste) et essayez de l’atteindre avec la seule touche Tab. S’il ne prend pas le focus, on ne peut pas le faire défiler au clavier.',
    'link-in-text-block':
      'Regardez les liens dans les paragraphes. Si seule la couleur les distingue du texte voisin, il leur faut un soulignement ou un contraste de 3:1 avec ce texte.',
    'no-autoplay-audio':
      'Chargez la page et écoutez. Tout son qui se lance seul pendant plus de trois secondes doit pouvoir être mis en pause ou arrêté, ou avoir son propre réglage de volume.',
    'avoid-inline-spacing':
      'Réglez l’interligne à 1,5 fois, l’espace entre paragraphes à 2 fois, entre lettres à 0,12 fois et entre mots à 0,16 fois la taille du texte, puis vérifiez que rien n’est coupé ni superposé. Ce sont les styles en ligne avec !important qui posent problème.',
    'p-as-heading':
      'Cherchez des paragraphes qui ressemblent à des titres. Un lecteur d’écran les lit comme du texte courant : ils n’existent pas pour qui navigue par titres.',
    'css-orientation-lock':
      'Tournez un téléphone ou une tablette. Le contenu doit fonctionner dans les deux orientations, sauf si l’une est indispensable, ce qui est rare hors des jeux et des instruments.',
  },
  reasons: {
    'color-contrast': 'demande les couleurs affichées du texte et du fond',
    'color-contrast-enhanced': 'demande les couleurs affichées du texte et du fond',
    'target-size': 'demande la taille des éléments ; sans mise en page, tout mesure 0×0',
    'scrollable-region-focusable': 'demande le débordement calculé',
    'link-in-text-block': 'demande les couleurs et décorations de texte affichées',
    'no-autoplay-audio': 'demande la durée des médias, qui ne sont jamais chargés',
    'avoid-inline-spacing': 'demande les espacements calculés après toutes les règles CSS',
    'p-as-heading': 'demande la taille et la graisse calculées du texte',
    'css-orientation-lock': 'demande l’évaluation des media queries CSS',
  },
}

export default fr
