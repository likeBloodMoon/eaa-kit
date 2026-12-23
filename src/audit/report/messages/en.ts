import { plural } from '../../../text.ts'
import type { ReportMessages } from './index.ts'

const n = (value: number, noun: string) => `${value} ${plural(value, noun)}`

/**
 * The report in English: the original, and the wording every other language is
 * a translation of. The advice for each rule is not repeated here. It lives
 * beside the rule in `remediation.ts`, `manual.ts` and `result.ts`, where the
 * console report reads it too.
 */
const en: ReportMessages = {
  lang: 'en',
  title: 'Accessibility audit',
  impacts: {
    critical: 'critical',
    serious: 'serious',
    moderate: 'moderate',
    minor: 'minor',
    unclassified: 'unclassified',
  },
  verdict: {
    unfinished: 'Could not finish',
    unfinishedDetail: (pages) =>
      `${n(pages, 'page')} could not be audited, so this run reached no verdict.`,
    fail: 'Violations found',
    failDetail: (violations, level) => `${n(violations, 'violation')} at or above ${level}.`,
    below: 'No violations at the threshold',
    belowDetail: (violations, level) =>
      `${n(violations, 'violation')} below ${level}, which do not fail the run.`,
    partial: 'No violations found, but the whole site was not measured',
    partialDetail: (missed, pages) =>
      `${missed}. This report describes ${n(pages, 'page')}, not the site.`,
    pass: 'No violations found',
    passDetail: 'Automated testing found nothing to report.',
  },
  missed: {
    unreachable: (pages) => `${pages} could not be reached`,
    errored: (pages) => `${pages} could not be audited`,
    truncated: 'the run stopped at its page limit',
  },
  baseline: {
    heading: 'Since the baseline',
    added: (count, level) =>
      `<strong>${count}</strong> new ${plural(count, 'violation')} at or above ${level}, which the baseline does not list`,
    accepted: (count) =>
      `<strong>${count}</strong> ${plural(count, 'element')} the baseline still accepts`,
    stale: (count) =>
      `<strong>${count}</strong> baseline ${plural(count, 'entry')} no longer found: fixed, or the element is gone`,
    expired: (count) =>
      `<strong>${count}</strong> baseline ${count === 1 ? 'entry has' : 'entries have'} expired and no longer ${count === 1 ? 'suppresses' : 'suppress'} anything`,
  },
  scoreboard: { violations: 'violations', notEvaluated: 'not evaluated' },
  issues: {
    heading: 'What to fix',
    distinct: (elements) => `${n(elements, 'distinct element')} to fix.`,
    spread: (violations, elements) =>
      `${n(violations, 'violation')} across the site, from ${n(elements, 'distinct element')}.`,
    fix: 'Fix.',
    more: (elements) => `…and ${n(elements, 'more element')}`,
    writtenIn: 'Written in',
    foundOn: (pages) => `Found on ${n(pages, 'page')}.`,
    shared: 'Identical on each — likely one shared component.',
    source: 'Source:',
    pages: (pages) => n(pages, 'page'),
  },
  run: {
    heading: 'The run',
    directory: 'Directory',
    baseUrl: 'Base URL',
    redirected: 'Redirected',
    pages: 'Pages',
    foundVia: 'Pages found via',
    engine: 'Engine',
    browserless: 'jsdom (browserless)',
    threshold: 'Threshold',
    thresholdValue: (level) => `${level} and above fails the run`,
    generated: 'Generated',
    reused: 'Reused',
    reusedValue: (pages) =>
      `${n(pages, 'page')} unchanged since the last run, so the earlier result was reused`,
    redirectedValue: (from, to, statuses, reason) =>
      `${from} redirected to ${to} (${statuses}; ${reason}), so this report is about ${to}`,
    redirectReasons: {
      'same-site': 'the same site at another address',
      flag: 'followed because --redirects follow was set',
      prompt: 'followed because it was approved when asked',
    },
    discovery: {
      directory: 'files in the build directory',
      manifest: "the build's own page list and links",
      sitemap: 'sitemap.xml and links',
      links: 'links from the entry page',
    },
  },
  notMeasured: {
    heading: 'What this run did not measure',
    intro: (pages) => `This report covers ${n(pages, 'page')}. It is not a description of
  the whole site, and a clean result here does not extend to anything listed below.`,
    truncated: (pages) => `The run stopped at its page limit, so pages beyond ${n(pages, 'page')}
  were never fetched. Raise <code>--max-pages</code> to go further.`,
    errored: (pages) => `${n(pages, 'page')} could not be audited after being
  fetched, and ${pages === 1 ? 'is' : 'are'} not counted anywhere in this report.`,
    unreachable: (pages) => `${n(pages, 'page')} could not be reached:`,
    more: (pages) => `…and ${n(pages, 'more page')}.`,
  },
  summary: {
    heading: 'Summary',
    violations: (violations, withViolations, pages, elements) =>
      `<strong>${n(violations, 'violation')}</strong> on ${withViolations} of ${n(pages, 'page')}, across ${n(elements, 'element')}`,
    failing: (count, level) => `<strong>${count}</strong> at or above ${level}`,
    needsReview: (count) =>
      `<strong>${count}</strong> ${count === 1 ? 'rule needs' : 'rules need'} manual review`,
    notEvaluated: (count) =>
      `<strong>${count}</strong> ${count === 1 ? 'rule was' : 'rules were'} not evaluated by this engine`,
    accepted: (count) =>
      `<strong>${count}</strong> ${count === 1 ? 'element is' : 'elements are'} accepted by the baseline, and not counted above`,
    passes: (
      passes,
      inapplicable,
    ) => `<strong>${passes}</strong> rule results were checked and met, and <strong>${inapplicable}</strong>
  found nothing on the page to check. Those two are counted separately and never added
  together: a rule with nothing to check is not a rule that passed, and a page with no
  images proves nothing about image alternatives.`,
  },
  pages: {
    heading: 'Pages',
    notAudited: 'Not audited',
    clean: 'No violations.',
    cleanNew: 'No new violations.',
    needsReview: 'needs manual review',
    review: 'A human has to decide these:',
    accepted: 'Accepted by the baseline. Still violations, and not counted above:',
    elements: (elements) => n(elements, 'element'),
    more: (elements) => `and ${n(elements, 'more element')}`,
    noCriterion: 'No mapped success criterion',
    passed: (count) => `${count} passed`,
    notApplicable: (count) => `${count} not applicable`,
    toReview: (count) => `${count} to review`,
    notEvaluated: (count) => `${count} not evaluated`,
  },
  notEvaluated: {
    heading: 'Not evaluated',
    intro: `This engine reached no verdict on these rules. They are never reported as passing.
Each one below says what to check by hand, because automated testing finds a minority of
accessibility barriers and this is where the rest of them are.`,
    onPages: (pages) => `on ${n(pages, 'page')}`,
    browser: 'Or run the audit again with <code>--browser</code>.',
  },
  coverage: {
    heading: 'Coverage of WCAG 2.2 AA',
    intro: (total, manual, evaluated) => `Of the ${total} success criteria at Levels A and AA,
  <strong>${manual}</strong> cannot be checked by any automated engine and
  need a person. This run reached a verdict on <strong>${evaluated}</strong>.`,
    evaluated: (count) => `<strong>${count}</strong> evaluated here`,
    notEvaluated: (count) => `<strong>${count}</strong> not evaluated by this engine`,
    browserWould: (count) => ` — a run with a real browser would answer ${count} of them`,
    nothingToCheck: (count) =>
      `<strong>${count}</strong> had rules that ran and found nothing on this site to check`,
    noRule: (count) => `<strong>${count}</strong> have no automated rule at all`,
    note: `These four are counted separately and never added together or divided into a score. Most
  of WCAG cannot be automated, and a percentage here would present that limit of automated
  testing as though it were a measurement of this site.`,
    criterion: 'Success criterion',
    level: 'Level',
    thisRun: 'This run',
    status: {
      evaluated: 'Evaluated',
      'not-evaluated': 'This engine could not evaluate it',
      'nothing-to-check': 'Rules ran and found nothing on this site to check',
      'no-automated-rule': 'No automated rule exists; a person must check it',
    },
    browserAnswers: '(a real browser would answer this)',
  },
  review: {
    recorded: (count) =>
      `A person recorded a result for ${count} of the criteria this run did not reach`,
    notMet: (count) => `${count} of them as not met`,
    notCounted: (count) => `${count} further entries were not counted`,
    claim: 'This is a claim by a person, not a measurement.',
    caveat: `eaa-kit cannot check that anything
  recorded in a review is true; it reports it as the claim it is.`,
    checked: (by, on, result) =>
      `checked by hand${by === undefined ? '' : ` by ${by}`} (${on}): ${result}`,
    noDate: 'no date recorded',
    because: (reason) => `, not counted: ${reason}`,
    ignored: {
      'engine-reached-a-verdict': 'this run reached its own verdict here',
      stale: 'older than the maximum age this run was given',
      undated: 'no date recorded, and a maximum age was set',
    },
    results: {},
  },
  footer: {
    generated: (link) => `Generated with ${link}. Automated
    testing finds a minority of accessibility barriers: it cannot judge whether alternative
    text is accurate, whether a page makes sense in reading order, or whether a form can
    actually be completed with a screen reader.`,
    claim: `<strong>A report with no findings is not a compliance statement.</strong> It means
    nothing was found by this engine, which is not the same as a site being accessible.`,
  },
  placeholders: {},
  rules: {},
  frameworkFixes: {},
  manual: {},
  reasons: {},
}

export default en
