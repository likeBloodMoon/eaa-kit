import { createRequire } from 'node:module'
import type { Discovery, EntryRedirect } from '../../completeness.ts'
import type { CriterionCoverage } from '../../coverage.ts'
import type { ImpactLevel } from '../../impact.ts'
import type { CriterionReview, ReviewIgnored } from '../../review.ts'

/**
 * Everything the HTML report says, in one language.
 *
 * The HTML report is the one document that leaves the building: it goes to the
 * client whose site it is, who may not read English. The console, JSON, SARIF
 * and Markdown reports are for the people and programs that ran the audit, and
 * stay in English.
 *
 * Every counted sentence is a function, because plurals are a matter of
 * grammar and not of adding an `s`. Values arrive already escaped. A message
 * may hold markup, and is written by this project, never by a site.
 */
export interface ReportMessages {
  /** BCP 47, for the document's `lang`. */
  lang: ReportLanguage
  title: string
  impacts: Record<ImpactLevel | 'unclassified', string>
  verdict: {
    unfinished: string
    unfinishedDetail: (pages: number) => string
    fail: string
    failDetail: (violations: number, level: string) => string
    below: string
    belowDetail: (violations: number, level: string) => string
    partial: string
    partialDetail: (missed: string, pages: number) => string
    pass: string
    passDetail: string
  }
  missed: {
    unreachable: (pages: number) => string
    errored: (pages: number) => string
    truncated: string
  }
  baseline: {
    heading: string
    added: (count: number, level: string) => string
    accepted: (count: number) => string
    stale: (count: number) => string
    expired: (count: number) => string
  }
  scoreboard: { violations: string; notEvaluated: string }
  issues: {
    heading: string
    distinct: (elements: number) => string
    spread: (violations: number, elements: number) => string
    fix: string
    more: (elements: number) => string
    writtenIn: string
    foundOn: (pages: number) => string
    shared: string
    source: string
    pages: (pages: number) => string
  }
  run: {
    heading: string
    directory: string
    baseUrl: string
    redirected: string
    pages: string
    foundVia: string
    engine: string
    browserless: string
    threshold: string
    thresholdValue: (level: string) => string
    generated: string
    reused: string
    reusedValue: (pages: number) => string
    redirectedValue: (from: string, to: string, statuses: string, reason: string) => string
    redirectReasons: Record<EntryRedirect['followedBecause'], string>
    discovery: Record<Discovery, string>
  }
  notMeasured: {
    heading: string
    intro: (pages: number) => string
    truncated: (pages: number) => string
    errored: (pages: number) => string
    unreachable: (pages: number) => string
    more: (pages: number) => string
  }
  summary: {
    heading: string
    violations: (
      violations: number,
      withViolations: number,
      pages: number,
      elements: number,
    ) => string
    failing: (count: number, level: string) => string
    needsReview: (count: number) => string
    notEvaluated: (count: number) => string
    accepted: (count: number) => string
    passes: (passes: number, inapplicable: number) => string
  }
  pages: {
    heading: string
    notAudited: string
    clean: string
    cleanNew: string
    needsReview: string
    review: string
    accepted: string
    elements: (elements: number) => string
    more: (elements: number) => string
    noCriterion: string
    passed: (count: number) => string
    notApplicable: (count: number) => string
    toReview: (count: number) => string
    notEvaluated: (count: number) => string
  }
  notEvaluated: {
    heading: string
    intro: string
    onPages: (pages: number) => string
    browser: string
  }
  coverage: {
    heading: string
    intro: (total: number, manual: number, evaluated: number) => string
    evaluated: (count: number) => string
    notEvaluated: (count: number) => string
    browserWould: (count: number) => string
    nothingToCheck: (count: number) => string
    noRule: (count: number) => string
    note: string
    criterion: string
    level: string
    thisRun: string
    status: Record<CriterionCoverage['status'], string>
    browserAnswers: string
  }
  review: {
    recorded: (count: number) => string
    notMet: (count: number) => string
    notCounted: (count: number) => string
    claim: string
    caveat: string
    checked: (by: string | undefined, on: string, result: string) => string
    noDate: string
    because: (reason: string) => string
    ignored: Record<ReviewIgnored, string>
    /** Results as recorded, where this language has another word for one. */
    results: Partial<Record<CriterionReview['result'], string>>
  }
  footer: { generated: (link: string) => string; claim: string }
  /** The English stand-in text in a suggested line, and this language's. */
  placeholders: Readonly<Record<string, string>>
  /**
   * What is wrong, who it stops and what to change, per rule. A rule that is
   * not here keeps its English text, marked as English.
   */
  rules: Readonly<Record<string, { help?: string; why: string; fix: string }>>
  /**
   * What is wrong, for the rules this project has no advice of its own for:
   * axe-core's own translation, where it ships one. Filled in on loading.
   */
  axeHelp?: Readonly<Record<string, string>>
  /** Fixes that differ by framework: `next`, then the rule. */
  frameworkFixes: Readonly<Record<string, Readonly<Record<string, string>>>>
  /** The check by hand, per rule the engine could not decide. */
  manual: Readonly<Record<string, string>>
  /** Why the engine could not decide it, per rule. */
  reasons: Readonly<Record<string, string>>
}

export const REPORT_LANGUAGES = ['en', 'de', 'fr', 'nl', 'es', 'it'] as const
export type ReportLanguage = (typeof REPORT_LANGUAGES)[number]

/**
 * The report language for a language tag: `de-AT` is `de`. Undefined where the
 * report has not been written in that language, so the caller can say so or
 * fall back, rather than this deciding for it.
 */
export function reportLanguage(tag: string): ReportLanguage | undefined {
  const base = tag.trim().toLowerCase().split(/[-_]/)[0]
  return REPORT_LANGUAGES.find((language) => language === base)
}

/** Loaded one at a time: a run needs one language, and most need none. */
export async function loadMessages(language: ReportLanguage): Promise<ReportMessages> {
  const messages = await catalogue(language)
  return language === 'en' ? messages : { ...messages, axeHelp: axeHelp(language) }
}

function axeHelp(language: ReportLanguage): Record<string, string> {
  try {
    const locale = createRequire(import.meta.url)(`axe-core/locales/${language}.json`) as {
      rules: Record<string, { help?: string }>
    }
    return Object.fromEntries(
      Object.entries(locale.rules).flatMap(([rule, { help }]) => (help ? [[rule, help]] : [])),
    )
  } catch {
    // A translation that is not there costs the reader an English sentence, not
    // the report.
    return {}
  }
}

async function catalogue(language: ReportLanguage): Promise<ReportMessages> {
  switch (language) {
    case 'en':
      return (await import('./en.ts')).default
    case 'de':
      return (await import('./de.ts')).default
    case 'fr':
      return (await import('./fr.ts')).default
    case 'nl':
      return (await import('./nl.ts')).default
    case 'es':
      return (await import('./es.ts')).default
    case 'it':
      return (await import('./it.ts')).default
  }
}
