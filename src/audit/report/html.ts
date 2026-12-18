import axe from 'axe-core'
import { collapse, count, escapeAttribute, escapeText, standardsReference } from '../../text.ts'
import { TOOL_VERSION } from '../../version.ts'
import {
  discoveryLabel,
  missedParts,
  type RunCompleteness,
  redirectPart,
  reusedPart,
} from '../completeness.ts'
import { type ComponentLocation, componentPath } from '../component.ts'
import { buildCoverage, type CriterionCoverage, reviewSummary } from '../coverage.ts'
import { byImpactThenRule, type ImpactLevel, impactLabel } from '../impact.ts'
import { blindRules, coverageParts, groupIssues, isShared, issueTotals } from '../issues.ts'
import { manualCheckFor, understandingUrl } from '../manual.ts'
import { remediationFor } from '../remediation.ts'
import { runEngine } from '../result.ts'
import { type ReviewOptions, reviewSentence } from '../review.ts'
import type { Finding, IncompleteFinding, PageAudit } from '../runners/jsdom.ts'
import { buildSummary, type JsonSummary } from './json.ts'

/**
 * A standalone HTML audit report.
 *
 * The console report is for the person who ran the command; JSON and SARIF are
 * for other programs. This one is for somebody who was not at the terminal —
 * the client whose site it is, or the colleague who has to fix it — so it is a
 * single file that can be attached to an email and opened, with no server, no
 * assets and no scripts.
 *
 * It says exactly what the console report says, in the same order and with the
 * same refusals: the four result categories stay apart, rules this engine could
 * not evaluate are named rather than quietly dropped, and nothing here adds up
 * to a compliance claim. A report with no findings means no findings were
 * found, which is not the same as a site being accessible, and the document
 * says so in its own footer rather than leaving the reader to infer it.
 */

/** Severity levels, worst first, as both the scoreboard and the summary list them. */
const IMPACT_ORDER = ['critical', 'serious', 'moderate', 'minor', 'unclassified'] as const

/** Elements listed per rule before the rest are summarised. */
const MAX_NODES = 5

/** Longest element markup shown before it is truncated. */
const MAX_SNIPPET = 200

export interface HtmlReportOptions {
  /** Maps an audited page to the source file that produced it, when known. */
  sourceFor?: (pagePath: string) => string | undefined
  /** Maps a failing element to the source file it was written in. */
  componentFor?: (html: string) => ComponentLocation | undefined
  /** Build directory the audit ran against. */
  directory: string
  /** Lowest impact that fails the run. */
  failOn: ImpactLevel
  /**
   * What the run measured and what it never reached.
   *
   * This document is the one that leaves the building — it is emailed to the
   * client whose site it is, who did not watch the run and never saw the
   * warnings it wrote to the terminal. If a crawl reached a fraction of the
   * site, this is the only place they will find that out.
   *
   * Optional only so a caller rendering a report by hand need not synthesise
   * one; the CLI always supplies it.
   */
  completeness?: RunCompleteness
  /**
   * Registry id of the framework this project uses, so the advice can be given
   * in its idiom where that differs.
   */
  framework?: string
  baseUrl?: string
  /** What a person recorded about the criteria this run could not reach. */
  review?: ReviewOptions
  /**
   * What the baseline said about this run, when one was used: entries whose
   * element was not found on an audited page (fixed, or gone), and entries
   * past their expiry date.
   */
  baseline?: { stale: number; expired: number }
  /** Injectable so tests and snapshots are not time-dependent. */
  now?: Date
}

export function buildHtmlReport(audits: readonly PageAudit[], options: HtmlReportOptions): string {
  const engine = runEngine(audits)
  // Counted once and handed to both the banner and the summary. Two parts of
  // one document disagreeing about how many violations there were is the kind
  // of bug nobody notices until a client does.
  const totals = buildSummary(audits, options.failOn)
  const generatedAt = (options.now ?? new Date()).toISOString()
  const title = `Accessibility audit · ${options.directory}`

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="eaa-kit ${escapeAttribute(TOOL_VERSION)}">
<title>${escapeText(title)}</title>
<style>
${STYLES}
</style>
</head>
<body>
<main>
<h1>Accessibility audit</h1>
${verdict(totals, options)}
${sinceBaseline(totals, options)}
${scoreboard(audits)}
${issues(audits, options)}
${runDetails(audits, engine, generatedAt, options)}
${notMeasured(options)}
${summary(totals, options)}
${pages(audits)}
${notEvaluated(audits)}
${coverageSection(audits, options)}
${footer()}
</main>
</body>
</html>
`
}

/**
 * The result, in words, before any of the detail.
 *
 * Not colour alone: the badge carries the word as well, because a reader who
 * cannot distinguish the two shades still has to be able to read the outcome —
 * which would be an embarrassing thing for this document in particular to get
 * wrong.
 */
function verdict(totals: JsonSummary, options: HtmlReportOptions): string {
  const unaudited = totals.pagesNotAudited

  if (unaudited > 0) {
    return banner(
      'broken',
      'Could not finish',
      `${count(unaudited, 'page')} could not be audited, so this run reached no verdict.`,
    )
  }
  if (totals.failing > 0) {
    return banner(
      'fail',
      'Violations found',
      `${count(totals.failing, 'violation')} at or above ${escapeText(options.failOn)}.`,
    )
  }
  const below = totals.violations - totals.failing
  if (below > 0) {
    return banner(
      'pass',
      'No violations at the threshold',
      `${count(below, 'violation')} below ${escapeText(options.failOn)}, which do not fail the run.`,
    )
  }

  // A clean result over part of a site is not the clean result it looks like,
  // and this is the document read by somebody who was not there to see the run
  // stop early. It gets its own banner rather than a footnote further down,
  // because the banner is the part that will be quoted.
  const completeness = options.completeness
  if (completeness && !completeness.complete) {
    return banner(
      'partial',
      'No violations found, but the whole site was not measured',
      `${escapeText(missedParts(completeness).join(', '))}. This report describes ${count(completeness.audited, 'page')}, not the site.`,
    )
  }

  return banner('pass', 'No violations found', 'Automated testing found nothing to report.')
}

/**
 * What changed since the baseline was recorded, for the reader who wants to
 * know whether things are getting better: what is new, what the project still
 * lives with, and what has been fixed since.
 *
 * Only with a baseline. Without one there is no "last time" this report can
 * speak for, and inventing one from an earlier run nobody pointed at would be
 * a comparison the reader never asked for.
 */
function sinceBaseline(totals: JsonSummary, options: HtmlReportOptions): string {
  const baseline = options.baseline
  if (baseline === undefined) return ''
  const items = [
    `<li><strong>${totals.failing}</strong> new ${totals.failing === 1 ? 'violation' : 'violations'} at or above ${escapeText(options.failOn)}, which the baseline does not list</li>`,
    `<li><strong>${totals.accepted}</strong> ${totals.accepted === 1 ? 'element' : 'elements'} the baseline still accepts</li>`,
    `<li><strong>${baseline.stale}</strong> baseline ${baseline.stale === 1 ? 'entry' : 'entries'} no longer found: fixed, or the element is gone</li>`,
  ]
  if (baseline.expired > 0) {
    items.push(
      `<li><strong>${baseline.expired}</strong> baseline ${baseline.expired === 1 ? 'entry has' : 'entries have'} expired and no longer ${baseline.expired === 1 ? 'suppresses' : 'suppress'} anything</li>`,
    )
  }
  return `<h2>Since the baseline</h2>\n<ul class="counts since">\n  ${items.join('\n  ')}\n</ul>`
}

function banner(kind: string, heading: string, detail: string): string {
  return `<p class="verdict ${escapeAttribute(kind)}"><strong>${escapeText(heading)}</strong> ${detail}</p>`
}

function runDetails(
  audits: readonly PageAudit[],
  engine: string,
  generatedAt: string,
  options: HtmlReportOptions,
): string {
  // The engine label has to follow the engine: calling a Chromium run
  // "browserless" is the kind of detail a reader will notice and stop trusting.
  const rows: Array<[string, string]> = [
    ['Directory', options.directory],
    ['Pages', String(audits.length)],
    ['Engine', engine === 'browser' ? 'Chromium' : 'jsdom (browserless)'],
    ['Threshold', `${options.failOn} and above fails the run`],
    ['Generated', generatedAt],
    ['eaa-kit', `${TOOL_VERSION} · axe-core ${axe.version}`],
  ]
  if (options.baseUrl) rows.splice(1, 0, ['Base URL', options.baseUrl])
  // How the pages were found belongs next to how many there were: "12 pages"
  // means something different when the site listed 200 in its sitemap.
  if (options.completeness) {
    rows.splice(2, 0, ['Pages found via', discoveryLabel(options.completeness.discovery)])
  }
  // In the run details rather than in "what this run did not measure": nothing
  // was missed, and a reader of this document — who was not at the terminal —
  // still has to be able to tell which pages were measured today.
  const reused = options.completeness ? reusedPart(options.completeness) : undefined
  if (reused !== undefined) rows.push(['Reused', reused])
  // Second, straight under what was audited: the address the reader typed is
  // not the site this document describes, and they will not find that out from
  // the list of pages.
  const redirected = options.completeness ? redirectPart(options.completeness) : undefined
  if (redirected !== undefined) rows.splice(1, 0, ['Redirected', redirected])

  const body = rows
    .map(
      ([term, value]) => `  <div><dt>${escapeText(term)}</dt><dd>${escapeText(value)}</dd></div>`,
    )
    .join('\n')

  return `<h2>The run</h2>\n<dl class="run">\n${body}\n</dl>`
}

/** Pages named individually before the rest are counted. */
const MAX_UNREACHABLE = 20

/**
 * The pages this run never reached, named rather than counted away.
 *
 * Named, because a count is not actionable: forty URLs that failed are a broken
 * link check, a server that fell over halfway, or a section behind a login, and
 * which of the three it was is only visible from the addresses. The reasons come
 * straight from the crawler, so a reader can tell a 404 from a timeout.
 */
function notMeasured(options: HtmlReportOptions): string {
  const completeness = options.completeness
  if (completeness === undefined || completeness.complete) return ''

  const parts: string[] = [
    '<h2>What this run did not measure</h2>',
    `<p>This report covers ${count(completeness.audited, 'page')}. It is not a description of
  the whole site, and a clean result here does not extend to anything listed below.</p>`,
  ]

  if (completeness.truncated) {
    parts.push(
      `<p class="note">The run stopped at its page limit, so pages beyond ${count(completeness.collected, 'page')}
  were never fetched. Raise <code>--max-pages</code> to go further.</p>`,
    )
  }

  if (completeness.errored > 0) {
    parts.push(
      `<p class="note">${count(completeness.errored, 'page')} could not be audited after being
  fetched, and ${completeness.errored === 1 ? 'is' : 'are'} not counted anywhere in this report.</p>`,
    )
  }

  if (completeness.unreachable.length > 0) {
    const shown = completeness.unreachable
      .slice(0, MAX_UNREACHABLE)
      .map(
        (item) =>
          `  <li><code>${escapeText(item.location)}</code> — ${escapeText(item.reason)}</li>`,
      )
      .join('\n')
    const rest = completeness.unreachable.length - MAX_UNREACHABLE
    parts.push(
      `<p>${count(completeness.unreachable.length, 'page')} could not be reached:</p>`,
      `<ul class="unreachable">\n${shown}\n</ul>`,
    )
    if (rest > 0) parts.push(`<p class="note">…and ${count(rest, 'more page')}.</p>`)
  }

  return parts.join('\n')
}

/**
 * The counts, taken from the JSON report's own tally rather than recomputed.
 *
 * Two reports of one run disagreeing about how many violations there were is
 * the kind of bug nobody notices until a client does, so there is one place
 * that counts.
 */
function summary(totals: JsonSummary, options: HtmlReportOptions): string {
  const impacts = IMPACT_ORDER.filter((impact) => totals.byImpact[impact] > 0)
    .map(
      (impact) =>
        `  <li><span class="badge ${escapeAttribute(impact)}">${escapeText(impact)}</span> ${totals.byImpact[impact]}</li>`,
    )
    .join('\n')

  return `<h2>Summary</h2>
<ul class="counts">
  <li><strong>${count(totals.violations, 'violation')}</strong> on ${totals.pagesWithViolations} of ${count(totals.pages, 'page')}, across ${count(totals.violatingElements, 'element')}</li>
  <li><strong>${totals.failing}</strong> at or above ${escapeText(options.failOn)}</li>
  <li><strong>${totals.needsReview}</strong> ${totals.needsReview === 1 ? 'rule needs' : 'rules need'} manual review</li>
  <li><strong>${totals.notEvaluated}</strong> ${totals.notEvaluated === 1 ? 'rule was' : 'rules were'} not evaluated by this engine</li>
${totals.accepted > 0 ? `  <li><strong>${totals.accepted}</strong> ${totals.accepted === 1 ? 'element is' : 'elements are'} accepted by the baseline, and not counted above</li>` : ''}
</ul>
${impacts ? `<ul class="impacts">\n${impacts}\n</ul>` : ''}
<p class="note">
  <strong>${totals.passes}</strong> rule results were checked and met, and <strong>${totals.inapplicable}</strong>
  found nothing on the page to check. Those two are counted separately and never added
  together: a rule with nothing to check is not a rule that passed, and a page with no
  images proves nothing about image alternatives.
</p>`
}

function pages(audits: readonly PageAudit[]): string {
  const sections = audits.map(pageSection).join('\n')
  return `<h2>Pages</h2>\n${sections}`
}

function pageSection(audit: PageAudit): string {
  const heading = `<h3 class="page">${escapeText(audit.relativePath)}</h3>`

  if (audit.error) {
    return `${heading}
<p class="verdict broken"><strong>Not audited</strong> ${escapeText(audit.error)}</p>`
  }

  const parts: string[] = [heading]

  if (audit.violations.length === 0) {
    // "No violations" would be a lie on a page whose violations were all
    // accepted by a baseline. They are still there; they just do not fail.
    parts.push(
      (audit.accepted ?? []).length === 0
        ? '<p class="clean">No violations.</p>'
        : '<p class="coverage">No new violations.</p>',
    )
  } else {
    const findings = [...audit.violations].sort(byImpactThenRule).map(violation).join('\n')
    parts.push(`<ol class="findings">\n${findings}\n</ol>`)
  }

  const review = audit.incomplete.filter((finding) => finding.reason === 'needs-review')
  if (review.length > 0) {
    const items = review
      .map(
        (finding) =>
          `  <li><code>${escapeText(finding.ruleId)}</code> needs manual review${standards(finding)}</li>`,
      )
      .join('\n')
    parts.push(`<p class="review-heading">A human has to decide these:</p>\n<ul>\n${items}\n</ul>`)
  }

  const accepted = audit.accepted ?? []
  if (accepted.length > 0) {
    const items = [...accepted]
      .sort(byImpactThenRule)
      .map(
        (finding) =>
          `  <li><code>${escapeText(finding.ruleId)}</code> — ${escapeText(finding.help)} (${count(finding.nodes.length, 'element')})</li>`,
      )
      .join('\n')
    parts.push(
      `<p class="accepted-heading">Accepted by the baseline. Still violations, and not counted above:</p>\n<ul class="accepted">\n${items}\n</ul>`,
    )
  }

  parts.push(coverage(audit))
  return parts.join('\n')
}

function violation(finding: Finding): string {
  const impact = impactLabel(finding.impact)
  const shown = finding.nodes.slice(0, MAX_NODES)
  const remaining = finding.nodes.length - shown.length

  const nodes = shown
    .map(
      (node) => `    <li>
      <code class="selector">${escapeText(node.target.join(' '))}</code>
      <pre><code>${escapeText(collapse(node.html, MAX_SNIPPET))}</code></pre>
    </li>`,
    )
    .join('\n')

  const more =
    remaining > 0 ? `\n    <li class="more">and ${count(remaining, 'more element')}</li>` : ''

  return `  <li class="finding">
    <p class="rule">
      <span class="badge ${escapeAttribute(impact)}">${escapeText(impact)}</span>
      <code>${escapeText(finding.ruleId)}</code>
      <a href="${escapeAttribute(finding.helpUrl)}">${escapeText(finding.help)}</a>
    </p>
    <p class="standards">${standardsText(finding) || 'No mapped success criterion'}</p>
    <ul class="nodes">
${nodes}${more}
    </ul>
  </li>`
}

function coverage(audit: PageAudit): string {
  return `<p class="coverage">${escapeText(coverageParts(audit).join(' · '))}</p>`
}

/**
 * Rules this engine reached no verdict on, listed once at the end.
 *
 * They are never reported as passing, and leaving them out entirely would let
 * the reader take the rest of the document for full coverage.
 */
function notEvaluated(audits: readonly PageAudit[]): string {
  const blind = blindRules(audits)
  if (blind.length === 0) return ''

  const items = blind
    .map(
      ({ ruleId, pages, finding }) => `  <li>
    <code>${escapeText(ruleId)}</code> on ${count(pages, 'page')}${standards(finding)}
    <span class="reason">${escapeText(finding.reasonDetail)}</span>
${manualBlock(ruleId, finding)}
  </li>`,
    )
    .join('\n')

  return `<h2>Not evaluated</h2>
<p>This engine reached no verdict on these rules. They are never reported as passing.
Each one below says what to check by hand, because automated testing finds a minority of
accessibility barriers and this is where the rest of them are.</p>
<ul class="not-evaluated">
${items}
</ul>`
}

/**
 * How much of the standard this run could reach.
 *
 * Always included, and placed last, where a reader who has been through the
 * findings arrives at the limits of what produced them. The counts are shown as
 * four separate figures and never as a ratio: `no automated rule` is the
 * majority of WCAG, and a percentage would present a limit of automated testing
 * as a property of this site.
 */
function coverageSection(audits: readonly PageAudit[], options: HtmlReportOptions): string {
  const coverage = buildCoverage(audits, undefined, options.review)

  const rows = coverage.criteria
    .map((criterion) => {
      const url = understandingUrl(criterion.number)
      const name = escapeText(`${criterion.number} ${criterion.title}`)
      const linked = url === undefined ? name : `<a href="${escapeAttribute(url)}">${name}</a>`
      return `  <tr class="${escapeAttribute(criterion.status)}">
    <td>${linked}</td>
    <td>${escapeText(criterion.level)}</td>
    <td>${statusText(criterion)}${reviewCell(criterion)}</td>
  </tr>`
    })
    .join('\n')

  return `<h2>Coverage of WCAG 2.2 AA</h2>
<p>Of the ${coverage.total} success criteria at Levels A and AA,
  <strong>${coverage.noAutomatedRule}</strong> cannot be checked by any automated engine and
  need a person. This run reached a verdict on <strong>${coverage.evaluated}</strong>.</p>
<ul class="counts">
  <li><strong>${coverage.evaluated}</strong> evaluated here</li>
  <li><strong>${coverage.notEvaluated}</strong> not evaluated by this engine${
    coverage.browserWouldAnswer > 0
      ? ` — a run with a real browser would answer ${coverage.browserWouldAnswer} of them`
      : ''
  }</li>
  <li><strong>${coverage.nothingToCheck}</strong> had rules that ran and found nothing on this site to check</li>
  <li><strong>${coverage.noAutomatedRule}</strong> have no automated rule at all</li>
</ul>
<p class="note">
  These four are counted separately and never added together or divided into a score. Most
  of WCAG cannot be automated, and a percentage here would present that limit of automated
  testing as though it were a measurement of this site.
</p>
${reviewParagraph(coverage)}
<div class="scroll">
<table class="coverage">
<thead><tr><th>Success criterion</th><th>Level</th><th>This run</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>
</div>`
}

/**
 * What a person recorded, where a review was supplied.
 *
 * Its own paragraph, under the four counts and visibly apart from them: the
 * counts are what an engine measured and this is what somebody says they
 * checked. This document is the one that leaves the building, so the difference
 * between the two has to survive being quoted.
 */
function reviewParagraph(coverage: ReturnType<typeof buildCoverage>): string {
  const summary = reviewSummary(coverage)
  if (summary === undefined) return ''

  return `<p class="note review">${escapeText(summary)} eaa-kit cannot check that anything
  recorded in a review is true; it reports it as the claim it is.</p>`
}

function statusText(criterion: CriterionCoverage): string {
  const browser = criterion.browserWouldAnswer ? ' <em>(a real browser would answer this)</em>' : ''
  switch (criterion.status) {
    case 'evaluated':
      return `Evaluated${browser}`
    case 'not-evaluated':
      return `This engine could not evaluate it${browser}`
    case 'nothing-to-check':
      return 'Rules ran and found nothing on this site to check'
    case 'no-automated-rule':
      return 'No automated rule exists; a person must check it'
  }
}

/**
 * What a person recorded about this criterion, in the cell that says what the
 * run reached. The same sentence the console report prints, from the same
 * function, so two documents of one run cannot word it differently.
 */
function reviewCell(criterion: CriterionCoverage): string {
  const review = criterion.review
  if (review === undefined) return ''

  return `<br><span class="reviewed">${escapeText(reviewSentence(review))}</span>`
}

function footer(): string {
  return `<hr>
<footer>
  <p>
    Generated with <a href="https://github.com/likeBloodMoon/eaa-kit">eaa-kit</a>. Automated
    testing finds a minority of accessibility barriers: it cannot judge whether alternative
    text is accurate, whether a page makes sense in reading order, or whether a form can
    actually be completed with a screen reader.
  </p>
  <p>
    <strong>A report with no findings is not a compliance statement.</strong> It means
    nothing was found by this engine, which is not the same as a site being accessible.
  </p>
</footer>`
}

function standards(finding: Finding): string {
  const text = standardsText(finding)
  return text ? ` — ${text}` : ''
}

function standardsText(finding: Finding): string {
  return escapeText(standardsReference(finding.successCriteria, finding.enClauses))
}

const STYLES = `:root { color-scheme: light dark; }
body { margin: 0; background: #ffffff; color: #1a1a1a;
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; line-height: 1.6; }
main { max-width: 60rem; margin: 0 auto; padding: 2rem 1.25rem 4rem; }
h1 { font-size: 1.9rem; line-height: 1.25; margin: 0 0 1rem; }
h2 { font-size: 1.35rem; margin: 2.5rem 0 0.75rem; padding-top: 1.5rem;
  border-top: 1px solid #d4d4d4; }
h3.page { font-size: 1.05rem; margin: 2rem 0 0.5rem; font-family: ui-monospace, monospace; }
p { margin: 0 0 1rem; }
a { color: #0b4fa8; }
a:focus-visible { outline: 3px solid currentColor; outline-offset: 2px; }
code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.9em; }
pre { margin: 0.4rem 0 0; padding: 0.6rem 0.75rem; overflow-x: auto;
  background: #f4f4f5; border-radius: 4px; }
pre code { font-size: 0.85em; }
ul, ol { margin: 0 0 1rem; padding-left: 1.25rem; }
li + li { margin-top: 0.5rem; }
.verdict { padding: 0.75rem 1rem; border-radius: 4px; border-left: 4px solid; }
.verdict.pass { background: #eef7ee; border-color: #216e39; }
.verdict.fail { background: #fdeeee; border-color: #a01b1b; }
.verdict.broken { background: #fdf4e3; border-color: #8a5a00; }
.verdict.partial { background: #fdf4e3; border-color: #8a5a00; }
.badge { display: inline-block; padding: 0 0.45rem; border-radius: 3px; font-size: 0.8rem;
  font-weight: 600; border: 1px solid; }
.badge.critical { background: #fdeeee; border-color: #a01b1b; color: #7a1414; }
.badge.serious { background: #fdf1e8; border-color: #a4531b; color: #7d3f14; }
.badge.moderate { background: #fdf9e3; border-color: #7a6100; color: #5c4900; }
.badge.minor { background: #eef2f8; border-color: #40556f; color: #33455a; }
.badge.unclassified { background: #f1f1f1; border-color: #565656; color: #444444; }
dl.run { display: grid; grid-template-columns: max-content 1fr; gap: 0.25rem 1.5rem; margin: 0; }
dl.run > div { display: contents; }
dl.run dt { font-weight: 600; }
dl.run dd { margin: 0; }
ul.counts, ul.impacts { list-style: none; padding-left: 0; }
ul.impacts li { display: inline-block; margin-right: 1rem; }
ol.findings { list-style: none; padding-left: 0; }
li.finding { margin: 0 0 1.5rem; padding-left: 0.9rem; border-left: 3px solid #d4d4d4; }
p.rule { margin-bottom: 0.25rem; }
p.standards, p.coverage, .reason, li.more, p.accepted-heading, ul.accepted { color: #4a4a4a; font-size: 0.9rem; }
p.coverage { margin-top: 0.5rem; }
ul.nodes { list-style: none; padding-left: 0; }
ul.unreachable { padding-left: 1.25rem; }
.remediation { border-left: 3px solid #c9c9c9; padding: 0.1rem 0 0.1rem 0.75rem; margin: 0.5rem 0; }
.remediation .why { margin: 0.3rem 0; opacity: 0.85; }
.remediation .fix { margin: 0.3rem 0; }
pre.suggested { background: #eef7ee; border-left: 3px solid #216e39; padding: 0.5rem; overflow-x: auto; }
.scroll { overflow-x: auto; }
table.coverage { border-collapse: collapse; width: 100%; font-size: 0.95em; }
table.coverage th, table.coverage td { text-align: left; padding: 0.3rem 0.6rem; border-bottom: 1px solid #e3e3e3; vertical-align: top; }
table.coverage tr.evaluated td:last-child { color: #216e39; }
table.coverage em { font-style: normal; opacity: 0.75; }
ul.unreachable li { margin-bottom: 0.2rem; overflow-wrap: anywhere; }
code.selector { color: #4a4a4a; }
.reviewed { color: #4a4a4a; font-size: 0.95em; }
p.note.review { border-left: 3px solid #c9c9c9; padding-left: 0.75rem; }
p.clean { color: #216e39; }
p.note { font-size: 0.95rem; }
hr { border: 0; border-top: 1px solid #d4d4d4; margin: 3rem 0 1.5rem; }
footer { color: #4a4a4a; font-size: 0.9rem; }
.scoreboard { list-style: none; display: flex; flex-wrap: wrap; gap: 0.75rem;
  padding: 0; margin: 1.25rem 0 2rem; }
.tile { flex: 1 1 8rem; padding: 0.75rem 1rem; border: 1px solid; border-radius: 6px; }
.scoreboard > li + li { margin-top: 0; }
.tile .figure { display: block; font-size: 1.75rem; font-weight: 700; line-height: 1.1; }
.tile .label { font-size: 0.85rem; }
.tile.critical { background: #fdeeee; border-color: #a01b1b; color: #7a1414; }
.tile.serious { background: #fdf1e8; border-color: #a4531b; color: #7d3f14; }
.tile.moderate { background: #fdf9e3; border-color: #7a6100; color: #5c4900; }
.tile.minor { background: #eef2f8; border-color: #40556f; color: #33455a; }
.tile.unclassified { background: #f1f1f1; border-color: #565656; color: #444444; }
.tile.none { background: #eef7ee; border-color: #216e39; color: #17512a; }
.tile.unchecked { background: #f4f4f5; border-color: #565656; color: #444444; }
p.intro { color: #4a4a4a; }
p.manual { margin: 0.35rem 0; }
p.manual.browser, p.criteria { margin: 0.35rem 0; font-size: 0.9rem; color: #4a4a4a; }
ol.issues { list-style: none; padding: 0; }
li.issue { border: 1px solid #d7d7d7; border-radius: 6px; padding: 0.75rem 1rem;
  margin: 0 0 1rem; }
li.issue h3 { margin: 0 0 0.25rem; font-size: 1rem; display: flex; flex-wrap: wrap;
  gap: 0.5rem; align-items: baseline; }
li.issue .wcag { color: #4a4a4a; font-size: 0.85rem; font-weight: 400; }
p.help { margin: 0 0 0.75rem; }
.element { border-top: 1px solid #e6e6e6; padding-top: 0.75rem; margin-top: 0.75rem; }
.element:first-of-type { border-top: 0; padding-top: 0; margin-top: 0; }
p.reach, p.sources, p.selector, p.more, p.written-in { margin: 0.35rem 0; font-size: 0.9rem; color: #4a4a4a; }
.element details { font-size: 0.9rem; color: #4a4a4a; }
.element summary { cursor: pointer; }
ul.page-list { margin: 0.35rem 0 0; padding-left: 1.25rem; }
/* Screen only: a reader whose system is dark still prints on white paper. */
@media screen and (prefers-color-scheme: dark) {
  body { background: #121212; color: #ededed; }
  a { color: #9ec1ff; }
  h2, hr { border-color: #3a3a3a; }
  pre { background: #1e1e1e; }
  li.finding { border-color: #3a3a3a; }
  p.standards, p.coverage, .reason, li.more, code.selector, footer,
  p.accepted-heading, ul.accepted, .reviewed { color: #b6b6b6; }
  p.note.review { border-left-color: #555; }
  p.clean { color: #7ee2a8; }
  .verdict.pass { background: #10240f; border-color: #7ee2a8; }
  .verdict.fail { background: #2b1111; border-color: #ff9d9d; }
  .verdict.broken { background: #2b2310; border-color: #ffd28a; }
  .verdict.partial { background: #2b2310; border-color: #ffd28a; }
  table.coverage th, table.coverage td { border-bottom-color: #333; }
  table.coverage tr.evaluated td:last-child { color: #7ee2a8; }
  .remediation { border-left-color: #555; }
  pre.suggested { background: #10240f; border-left-color: #7ee2a8; }
  .tile.critical { background: #2b1111; border-color: #ff9d9d; color: #ffc9c9; }
  .tile.serious { background: #2b1d11; border-color: #ffb98a; color: #ffd7bd; }
  .tile.moderate { background: #2b2610; border-color: #f0d264; color: #f5e3a4; }
  .tile.minor { background: #161c25; border-color: #9db6d6; color: #c6d6ea; }
  .tile.unclassified { background: #1f1f1f; border-color: #9a9a9a; color: #d0d0d0; }
  .tile.none { background: #10240f; border-color: #7ee2a8; color: #b6f0cd; }
  .tile.unchecked { background: #1e1e1e; border-color: #9a9a9a; color: #d0d0d0; }
  p.intro, li.issue .wcag, p.reach, p.sources, p.selector, .element details,
  p.manual.browser, p.criteria { color: #b6b6b6; }
  li.issue { border-color: #3a3a3a; }
  .element { border-top-color: #2e2e2e; }
  .badge.critical { background: #2b1111; border-color: #ff9d9d; color: #ffc9c9; }
  .badge.serious { background: #2b1c11; border-color: #ffbb8a; color: #ffd9bd; }
  .badge.moderate { background: #262110; border-color: #ffe08a; color: #ffeec2; }
  .badge.minor { background: #16202b; border-color: #a8c6e8; color: #cfdff0; }
  .badge.unclassified { background: #1f1f1f; border-color: #b6b6b6; color: #d8d8d8; }
}
@media print {
  @page { margin: 16mm 14mm; }
  :root { color-scheme: light; }
  body { background: #ffffff; color: #000000; font-size: 10.5pt; line-height: 1.45; }
  main { max-width: none; padding: 0; }
  a { color: #000000; }
  /* Paper has no links, so the address goes beside the text it was behind. */
  a[href^="http"]::after { content: " <" attr(href) ">"; font-size: 0.8em; color: #333333;
    overflow-wrap: anywhere; }
  h1, h2, h3, p.rule, p.review-heading, p.accepted-heading { break-after: avoid; }
  h2 { margin-top: 1.5rem; padding-top: 0.75rem; }
  li.finding, li.issue, .element, .tile, .verdict, dl.run, tr, ul.counts { break-inside: avoid; }
  pre, pre code { white-space: pre-wrap; overflow-wrap: anywhere; overflow: visible; }
  .scroll { overflow: visible; }
  /* Collapsed detail is still detail: a printed report is read without a mouse. */
  details::details-content { content-visibility: visible; display: block; }
  summary { list-style: none; font-weight: 600; }
  .badge, .tile, .verdict, pre.suggested { print-color-adjust: exact;
    -webkit-print-color-adjust: exact; }
  .scoreboard { gap: 0.4rem; }
  .tile { padding: 0.4rem 0.6rem; }
}`

/**
 * The counts, worst first, with what was never checked beside them.
 *
 * A row of severity totals is the first thing anybody reads, and on its own it
 * is the one place this document could mislead: a client seeing "0 critical, 0
 * serious" concludes the site is fine, when the honest reading of that same run
 * may be that six whole rule categories could not be evaluated at all. So the
 * unevaluated count sits in the same row, in the same type size, rather than in
 * a section further down that nobody scrolls to.
 */
function scoreboard(audits: readonly PageAudit[]): string {
  const counted = new Map<string, number>()
  for (const issue of groupIssues(audits)) {
    const key = impactLabel(issue.impact)
    counted.set(key, (counted.get(key) ?? 0) + issue.occurrences)
  }

  const blind = blindRules(audits)

  // Only the levels that occurred, so a clean run is not a row of zeroes
  // implying the tool went looking for things it did not find.
  const tiles = IMPACT_ORDER.filter((level) => (counted.get(level) ?? 0) > 0).map(
    (level) =>
      `<li class="tile ${level}"><span class="figure">${counted.get(level)}</span> <span class="label">${level}</span></li>`,
  )

  if (tiles.length === 0) {
    tiles.push(
      '<li class="tile none"><span class="figure">0</span> <span class="label">violations</span></li>',
    )
  }

  if (blind.length > 0) {
    tiles.push(
      `<li class="tile unchecked"><span class="figure">${blind.length}</span> <span class="label">not evaluated</span></li>`,
    )
  }

  return `<ul class="scoreboard">\n${tiles.join('\n')}\n</ul>`
}

/**
 * What is broken, once per element rather than once per page.
 *
 * The page-by-page listing further down is the same information keyed the other
 * way round. It is the right shape for working through one page and the wrong
 * shape for deciding what to do: on a site built from components one broken
 * header is one line in one file, and a per-page listing reports it as many
 * findings without ever saying they are the same defect.
 */
function issues(audits: readonly PageAudit[], options: HtmlReportOptions): string {
  const found = groupIssues(audits)
  if (found.length === 0) return ''

  const { elements, occurrences } = issueTotals(found)

  const intro =
    occurrences === elements
      ? `${count(elements, 'distinct element')} to fix.`
      : `${count(occurrences, 'violation')} across the site, from ${count(elements, 'distinct element')}.`

  return `<h2 id="issues">What to fix</h2>
<p class="intro">${escapeText(intro)}</p>
<ol class="issues">
${found.map((issue) => issueSection(issue, options)).join('\n')}
</ol>`
}

function issueSection(
  issue: ReturnType<typeof groupIssues>[number],
  options: HtmlReportOptions,
): string {
  const impact = impactLabel(issue.impact)
  const criteria =
    issue.successCriteria.length > 0
      ? `<span class="wcag">WCAG ${escapeText(issue.successCriteria.join(' '))}</span>`
      : ''

  return `<li class="issue">
<h3><span class="badge ${impact}">${impact}</span> <code>${escapeText(issue.ruleId)}</code> ${criteria}</h3>
<p class="help">${escapeText(issue.help)}</p>
${remediationBlock(issue.ruleId, issue.elements[0]?.html, options)}
${issue.elements
  .slice(0, MAX_NODES)
  .map((element) => issueElement(element, options))
  .join('\n')}
${
  issue.elements.length > MAX_NODES
    ? `<p class="more">…and ${count(issue.elements.length - MAX_NODES, 'more element')}</p>`
    : ''
}
</li>`
}

/**
 * What to do about the rule, beside the finding rather than behind a link.
 *
 * The corrected line is built from the element that actually failed. A textbook
 * snippet is a second thing to translate before anybody can use it, and this
 * document is read by people who did not run the audit and may not write the
 * code either — the closer it gets to the line as it should have been, the less
 * of that translation is left to them.
 */
function remediationBlock(
  ruleId: string,
  html: string | undefined,
  options: HtmlReportOptions,
): string {
  const remediation = remediationFor(ruleId, options.framework)
  if (remediation === undefined) return ''

  const example = html === undefined ? undefined : remediation.example?.(html)

  return `<div class="remediation">
<p class="why">${escapeText(remediation.why)}</p>
<p class="fix"><strong>Fix.</strong> ${escapeText(remediation.fix)}</p>
${example === undefined ? '' : `<pre class="suggested"><code>${escapeText(collapse(example, MAX_SNIPPET))}</code></pre>`}
</div>`
}

function issueElement(
  element: ReturnType<typeof groupIssues>[number]['elements'][number],
  options: HtmlReportOptions,
): string {
  const sources = [
    ...new Set(
      element.pages
        .map((page) => options.sourceFor?.(page))
        .filter((source): source is string => source !== undefined),
    ),
  ]

  // The pages fold away because on a large site one element can appear on
  // hundreds, and the list is reference rather than the point. What it says
  // about the fix — one component, these files — stays open.
  const list = element.pages.map((page) => `<li>${escapeText(page)}</li>`).join('')

  // Above the pages: the component is where the fix goes, the pages are where
  // the symptom shows.
  const component = options.componentFor?.(element.html)

  return `<div class="element">
<pre><code>${escapeText(collapse(element.html, MAX_SNIPPET))}</code></pre>
${component === undefined ? '' : `<p class="written-in">Written in <code>${escapeText(componentPath(component))}</code></p>`}
${element.selector === '' ? '' : `<p class="selector"><code>${escapeText(element.selector)}</code></p>`}
<p class="reach">Found on ${count(element.pages.length, 'page')}.${
    isShared(element) ? ' <strong>Identical on each — likely one shared component.</strong>' : ''
  }</p>
${
  sources.length > 0
    ? `<p class="sources">Source: ${sources.map((source) => `<code>${escapeText(source)}</code>`).join(', ')}</p>`
    : ''
}
<details><summary>${count(element.pages.length, 'page')}</summary><ul class="page-list">${list}</ul></details>
</div>`
}

/**
 * The manual check for a rule, and where to read what the criterion requires.
 *
 * Unconditional here, unlike the console report, which hides it behind a flag.
 * This document is read once by somebody deciding what to do, not printed on
 * every run by somebody who has read it before.
 */
function manualBlock(ruleId: string, finding: IncompleteFinding): string {
  const manual = manualCheckFor(ruleId)
  const links = finding.successCriteria
    .map((criterion) => {
      const url = understandingUrl(criterion)
      return url === undefined
        ? undefined
        : `<a href="${escapeAttribute(url)}">WCAG ${escapeText(criterion)}</a>`
    })
    .filter((link) => link !== undefined)

  if (manual === undefined && links.length === 0) return ''

  return [
    manual === undefined ? '' : `    <p class="manual">${escapeText(manual.check)}</p>`,
    manual?.browserAnswers === true
      ? '    <p class="manual browser">Or run the audit again with <code>--browser</code>.</p>'
      : '',
    links.length === 0 ? '' : `    <p class="criteria">${links.join(' · ')}</p>`,
  ]
    .filter((line) => line !== '')
    .join('\n')
}
