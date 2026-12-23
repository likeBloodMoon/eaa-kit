import axe from 'axe-core'
import { collapse, escapeAttribute, escapeText, standardsReference } from '../../text.ts'
import { TOOL_VERSION } from '../../version.ts'
import type { RunCompleteness } from '../completeness.ts'
import { type ComponentLocation, componentPath } from '../component.ts'
import { buildCoverage, type CriterionCoverage } from '../coverage.ts'
import { byImpactThenRule, type ImpactLevel, impactLabel } from '../impact.ts'
import { blindRules, groupIssues, isShared, issueTotals } from '../issues.ts'
import { manualCheckFor, understandingUrl } from '../manual.ts'
import { remediationFor } from '../remediation.ts'
import { runEngine } from '../result.ts'
import type { ReviewOptions } from '../review.ts'
import type { Finding, IncompleteFinding, PageAudit } from '../runners/jsdom.ts'
import { buildSummary, type JsonSummary } from './json.ts'
import en from './messages/en.ts'
import type { ReportMessages } from './messages/index.ts'

/**
 * A standalone HTML audit report.
 *
 * The console report is for the person who ran the command; JSON and SARIF are
 * for other programs. This one is for somebody who was not at the terminal —
 * the client whose site it is, or the colleague who has to fix it — so it is a
 * single file that can be attached to an email and opened, with no server, no
 * assets and no scripts.
 *
 * It is also the one report written in the site's own language, from the
 * catalogues in `messages/`. What this project did not write (a rule axe-core
 * has no translation for, a server's error) stays in English and is marked so,
 * because a screen reader reads the page in the language it claims to be in.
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
  /** The language to write in; English without one. See `loadMessages`. */
  messages?: ReportMessages
  /** Injectable so tests and snapshots are not time-dependent. */
  now?: Date
}

/** The options with the language settled, as every section below takes them. */
type Context = Omit<HtmlReportOptions, 'messages'> & { t: ReportMessages }

export function buildHtmlReport(
  audits: readonly PageAudit[],
  { messages: t = en, ...given }: HtmlReportOptions,
): string {
  const options: Context = { ...given, t }
  const engine = runEngine(audits)
  // Counted once and handed to both the banner and the summary. Two parts of
  // one document disagreeing about how many violations there were is the kind
  // of bug nobody notices until a client does.
  const totals = buildSummary(audits, options.failOn)
  const generatedAt = (options.now ?? new Date()).toISOString()
  const title = `${t.title} · ${options.directory}`

  return `<!doctype html>
<html lang="${t.lang}">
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
<h1>${escapeText(t.title)}</h1>
${verdict(totals, options)}
${sinceBaseline(totals, options)}
${scoreboard(audits, t)}
${issues(audits, options)}
${runDetails(audits, engine, generatedAt, options)}
${notMeasured(options)}
${summary(totals, options)}
${pages(audits, t)}
${notEvaluated(audits, t)}
${coverageSection(audits, options)}
${footer(t)}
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
function verdict(totals: JsonSummary, options: Context): string {
  const { t } = options
  const level = escapeText(t.impacts[options.failOn])
  const unaudited = totals.pagesNotAudited

  if (unaudited > 0) {
    return banner('broken', t.verdict.unfinished, t.verdict.unfinishedDetail(unaudited))
  }
  if (totals.failing > 0) {
    return banner('fail', t.verdict.fail, t.verdict.failDetail(totals.failing, level))
  }
  const below = totals.violations - totals.failing
  if (below > 0) {
    return banner('pass', t.verdict.below, t.verdict.belowDetail(below, level))
  }

  // A clean result over part of a site is not the clean result it looks like,
  // and this is the document read by somebody who was not there to see the run
  // stop early. It gets its own banner rather than a footnote further down,
  // because the banner is the part that will be quoted.
  const completeness = options.completeness
  if (completeness && !completeness.complete) {
    return banner(
      'partial',
      t.verdict.partial,
      t.verdict.partialDetail(missed(completeness, t).join(', '), completeness.audited),
    )
  }

  return banner('pass', t.verdict.pass, t.verdict.passDetail)
}

/** What the run left out, in the order the console report names it. */
function missed(completeness: RunCompleteness, t: ReportMessages): string[] {
  const parts: string[] = []
  const { unreachable, errored, truncated } = completeness
  if (unreachable.length > 0) parts.push(t.missed.unreachable(unreachable.length))
  if (errored > 0) parts.push(t.missed.errored(errored))
  if (truncated) parts.push(t.missed.truncated)
  return parts
}

/** Text this project did not write and has no translation of, marked as English. */
function english(html: string, t: ReportMessages): string {
  return t.lang === 'en' ? html : `<span lang="en">${html}</span>`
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
function sinceBaseline(totals: JsonSummary, options: Context): string {
  const baseline = options.baseline
  if (baseline === undefined) return ''
  const { t } = options
  const items = [
    t.baseline.added(totals.failing, escapeText(t.impacts[options.failOn])),
    t.baseline.accepted(totals.accepted),
    t.baseline.stale(baseline.stale),
  ]
  if (baseline.expired > 0) items.push(t.baseline.expired(baseline.expired))
  const list = items.map((item) => `<li>${item}</li>`).join('\n  ')
  return `<h2>${escapeText(t.baseline.heading)}</h2>\n<ul class="counts since">\n  ${list}\n</ul>`
}

function banner(kind: string, heading: string, detail: string): string {
  return `<p class="verdict ${escapeAttribute(kind)}"><strong>${escapeText(heading)}</strong> ${detail}</p>`
}

function runDetails(
  audits: readonly PageAudit[],
  engine: string,
  generatedAt: string,
  options: Context,
): string {
  const { t } = options
  // The engine label has to follow the engine: calling a Chromium run
  // "browserless" is the kind of detail a reader will notice and stop trusting.
  const rows: Array<[string, string]> = [
    [t.run.directory, options.directory],
    [t.run.pages, String(audits.length)],
    [t.run.engine, engine === 'browser' ? 'Chromium' : t.run.browserless],
    [t.run.threshold, t.run.thresholdValue(t.impacts[options.failOn])],
    [t.run.generated, generatedAt],
    ['eaa-kit', `${TOOL_VERSION} · axe-core ${axe.version}`],
  ]
  if (options.baseUrl) rows.splice(1, 0, [t.run.baseUrl, options.baseUrl])
  // How the pages were found belongs next to how many there were: "12 pages"
  // means something different when the site listed 200 in its sitemap.
  if (options.completeness) {
    rows.splice(2, 0, [t.run.foundVia, t.run.discovery[options.completeness.discovery]])
  }
  // In the run details rather than in "what this run did not measure": nothing
  // was missed, and a reader of this document — who was not at the terminal —
  // still has to be able to tell which pages were measured today.
  const reused = options.completeness?.reused ?? 0
  if (reused > 0) rows.push([t.run.reused, t.run.reusedValue(reused)])
  // Second, straight under what was audited: the address the reader typed is
  // not the site this document describes, and they will not find that out from
  // the list of pages.
  const redirect = options.completeness?.entryRedirect
  if (redirect !== undefined) {
    const { requested, auditedFrom, statuses, followedBecause } = redirect
    const reason = t.run.redirectReasons[followedBecause]
    rows.splice(1, 0, [
      t.run.redirected,
      t.run.redirectedValue(requested, auditedFrom, statuses.join(' → '), reason),
    ])
  }

  const body = rows
    .map(
      ([term, value]) => `  <div><dt>${escapeText(term)}</dt><dd>${escapeText(value)}</dd></div>`,
    )
    .join('\n')

  return `<h2>${escapeText(t.run.heading)}</h2>\n<dl class="run">\n${body}\n</dl>`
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
function notMeasured(options: Context): string {
  const completeness = options.completeness
  if (completeness === undefined || completeness.complete) return ''

  const { t } = options
  const parts: string[] = [
    `<h2>${escapeText(t.notMeasured.heading)}</h2>`,
    `<p>${t.notMeasured.intro(completeness.audited)}</p>`,
  ]

  if (completeness.truncated) {
    parts.push(`<p class="note">${t.notMeasured.truncated(completeness.collected)}</p>`)
  }

  if (completeness.errored > 0) {
    parts.push(`<p class="note">${t.notMeasured.errored(completeness.errored)}</p>`)
  }

  if (completeness.unreachable.length > 0) {
    const shown = completeness.unreachable
      .slice(0, MAX_UNREACHABLE)
      .map(
        (item) =>
          `  <li><code>${escapeText(item.location)}</code> — ${english(escapeText(item.reason), t)}</li>`,
      )
      .join('\n')
    const rest = completeness.unreachable.length - MAX_UNREACHABLE
    parts.push(
      `<p>${t.notMeasured.unreachable(completeness.unreachable.length)}</p>`,
      `<ul class="unreachable">\n${shown}\n</ul>`,
    )
    if (rest > 0) parts.push(`<p class="note">${t.notMeasured.more(rest)}</p>`)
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
function summary(totals: JsonSummary, options: Context): string {
  const { t } = options
  const impacts = IMPACT_ORDER.filter((impact) => totals.byImpact[impact] > 0)
    .map(
      (impact) =>
        `  <li><span class="badge ${escapeAttribute(impact)}">${escapeText(t.impacts[impact])}</span> ${totals.byImpact[impact]}</li>`,
    )
    .join('\n')

  return `<h2>${escapeText(t.summary.heading)}</h2>
<ul class="counts">
  <li>${t.summary.violations(totals.violations, totals.pagesWithViolations, totals.pages, totals.violatingElements)}</li>
  <li>${t.summary.failing(totals.failing, escapeText(t.impacts[options.failOn]))}</li>
  <li>${t.summary.needsReview(totals.needsReview)}</li>
  <li>${t.summary.notEvaluated(totals.notEvaluated)}</li>
${totals.accepted > 0 ? `  <li>${t.summary.accepted(totals.accepted)}</li>` : ''}
</ul>
${impacts ? `<ul class="impacts">\n${impacts}\n</ul>` : ''}
<p class="note">
  ${t.summary.passes(totals.passes, totals.inapplicable)}
</p>`
}

function pages(audits: readonly PageAudit[], t: ReportMessages): string {
  const sections = audits.map((audit) => pageSection(audit, t)).join('\n')
  return `<h2>${escapeText(t.pages.heading)}</h2>\n${sections}`
}

function pageSection(audit: PageAudit, t: ReportMessages): string {
  const heading = `<h3 class="page">${escapeText(audit.relativePath)}</h3>`

  if (audit.error) {
    return `${heading}
<p class="verdict broken"><strong>${escapeText(t.pages.notAudited)}</strong> ${english(escapeText(audit.error), t)}</p>`
  }

  const parts: string[] = [heading]

  if (audit.violations.length === 0) {
    // "No violations" would be a lie on a page whose violations were all
    // accepted by a baseline. They are still there; they just do not fail.
    parts.push(
      (audit.accepted ?? []).length === 0
        ? `<p class="clean">${t.pages.clean}</p>`
        : `<p class="coverage">${t.pages.cleanNew}</p>`,
    )
  } else {
    const findings = [...audit.violations]
      .sort(byImpactThenRule)
      .map((finding) => violation(finding, t))
      .join('\n')
    parts.push(`<ol class="findings">\n${findings}\n</ol>`)
  }

  const review = audit.incomplete.filter((finding) => finding.reason === 'needs-review')
  if (review.length > 0) {
    const items = review
      .map(
        (finding) =>
          `  <li><code>${escapeText(finding.ruleId)}</code> ${t.pages.needsReview}${standards(finding)}</li>`,
      )
      .join('\n')
    parts.push(`<p class="review-heading">${t.pages.review}</p>\n<ul>\n${items}\n</ul>`)
  }

  const accepted = audit.accepted ?? []
  if (accepted.length > 0) {
    const items = [...accepted]
      .sort(byImpactThenRule)
      .map(
        (finding) =>
          `  <li><code>${escapeText(finding.ruleId)}</code> — ${help(finding, t)} (${t.pages.elements(finding.nodes.length)})</li>`,
      )
      .join('\n')
    parts.push(
      `<p class="accepted-heading">${t.pages.accepted}</p>\n<ul class="accepted">\n${items}\n</ul>`,
    )
  }

  parts.push(coverage(audit, t))
  return parts.join('\n')
}

/** What the rule asks for, in the report's language where there is a wording for it. */
function help(rule: { ruleId: string; help: string }, t: ReportMessages): string {
  const translated = t.rules[rule.ruleId]?.help ?? t.axeHelp?.[rule.ruleId]
  return translated === undefined ? english(escapeText(rule.help), t) : escapeText(translated)
}

function violation(finding: Finding, t: ReportMessages): string {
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

  const more = remaining > 0 ? `\n    <li class="more">${t.pages.more(remaining)}</li>` : ''

  return `  <li class="finding">
    <p class="rule">
      <span class="badge ${escapeAttribute(impact)}">${escapeText(t.impacts[impact])}</span>
      <code>${escapeText(finding.ruleId)}</code>
      <a href="${escapeAttribute(finding.helpUrl)}">${help(finding, t)}</a>
    </p>
    <p class="standards">${standardsText(finding) || t.pages.noCriterion}</p>
    <ul class="nodes">
${nodes}${more}
    </ul>
  </li>`
}

function coverage(audit: PageAudit, t: ReportMessages): string {
  const blind = audit.incomplete.filter((finding) => finding.reason === 'engine-limitation').length
  const review = audit.incomplete.length - blind
  const parts = [
    t.pages.passed(audit.passes.length),
    t.pages.notApplicable(audit.inapplicable.length),
  ]
  if (review > 0) parts.push(t.pages.toReview(review))
  if (blind > 0) parts.push(t.pages.notEvaluated(blind))
  return `<p class="coverage">${escapeText(parts.join(' · '))}</p>`
}

/**
 * Rules this engine reached no verdict on, listed once at the end.
 *
 * They are never reported as passing, and leaving them out entirely would let
 * the reader take the rest of the document for full coverage.
 */
function notEvaluated(audits: readonly PageAudit[], t: ReportMessages): string {
  const blind = blindRules(audits)
  if (blind.length === 0) return ''

  const items = blind
    .map(
      ({ ruleId, pages, finding }) => `  <li>
    <code>${escapeText(ruleId)}</code> ${t.notEvaluated.onPages(pages)}${standards(finding)}
    <span class="reason">${reason(ruleId, finding, t)}</span>
${manualBlock(ruleId, finding, t)}
  </li>`,
    )
    .join('\n')

  return `<h2>${escapeText(t.notEvaluated.heading)}</h2>
<p>${t.notEvaluated.intro}</p>
<ul class="not-evaluated">
${items}
</ul>`
}

function reason(ruleId: string, finding: IncompleteFinding, t: ReportMessages): string {
  const translated = t.reasons[ruleId]
  return translated === undefined
    ? english(escapeText(finding.reasonDetail), t)
    : escapeText(translated)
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
function coverageSection(audits: readonly PageAudit[], options: Context): string {
  const { t } = options
  const coverage = buildCoverage(audits, undefined, options.review)

  const rows = coverage.criteria
    .map((criterion) => {
      const url = understandingUrl(criterion.number)
      const name = escapeText(`${criterion.number} ${criterion.title}`)
      const linked = url === undefined ? name : `<a href="${escapeAttribute(url)}">${name}</a>`
      // WCAG's own names for its criteria, which are what people search for.
      return `  <tr class="${escapeAttribute(criterion.status)}">
    <td>${english(linked, t)}</td>
    <td>${escapeText(criterion.level)}</td>
    <td>${statusText(criterion, t)}${reviewCell(criterion, t)}</td>
  </tr>`
    })
    .join('\n')

  return `<h2>${escapeText(t.coverage.heading)}</h2>
<p>${t.coverage.intro(coverage.total, coverage.noAutomatedRule, coverage.evaluated)}</p>
<ul class="counts">
  <li>${t.coverage.evaluated(coverage.evaluated)}</li>
  <li>${t.coverage.notEvaluated(coverage.notEvaluated)}${
    coverage.browserWouldAnswer > 0 ? t.coverage.browserWould(coverage.browserWouldAnswer) : ''
  }</li>
  <li>${t.coverage.nothingToCheck(coverage.nothingToCheck)}</li>
  <li>${t.coverage.noRule(coverage.noAutomatedRule)}</li>
</ul>
<p class="note">
  ${t.coverage.note}
</p>
${reviewParagraph(coverage, t)}
<div class="scroll">
<table class="coverage">
<thead><tr><th>${t.coverage.criterion}</th><th>${t.coverage.level}</th><th>${t.coverage.thisRun}</th></tr></thead>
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
function reviewParagraph(coverage: ReturnType<typeof buildCoverage>, t: ReportMessages): string {
  if (coverage.reviewed === 0 && coverage.reviewNotCounted === 0) return ''

  const parts = [t.review.recorded(coverage.reviewed)]
  if (coverage.reviewedNotMet > 0) parts.push(t.review.notMet(coverage.reviewedNotMet))
  if (coverage.reviewNotCounted > 0) parts.push(t.review.notCounted(coverage.reviewNotCounted))
  const recorded = `${parts.join('; ')}. ${t.review.claim}`
  return `<p class="note review">${escapeText(recorded)} ${t.review.caveat}</p>`
}

function statusText(criterion: CriterionCoverage, t: ReportMessages): string {
  const browser = criterion.browserWouldAnswer ? ` <em>${t.coverage.browserAnswers}</em>` : ''
  return `${t.coverage.status[criterion.status]}${browser}`
}

/**
 * What a person recorded about this criterion, in the cell that says what the
 * run reached. In English it is word for word what the console report prints,
 * which a test holds it to.
 */
function reviewCell(criterion: CriterionCoverage, t: ReportMessages): string {
  const review = criterion.review
  if (review === undefined) return ''

  const { reviewedBy, reviewedOn, result, counts, ignored } = review
  const said = t.review.checked(
    reviewedBy,
    reviewedOn ?? t.review.noDate,
    t.review.results[result] ?? result,
  )
  const because = counts ? '' : t.review.because(t.review.ignored[ignored ?? 'stale'])
  return `<br><span class="reviewed">${escapeText(`${said}${because}`)}</span>`
}

function footer(t: ReportMessages): string {
  const link = '<a href="https://github.com/likeBloodMoon/eaa-kit">eaa-kit</a>'
  return `<hr>
<footer>
  <p>
    ${t.footer.generated(link)}
  </p>
  <p>
    ${t.footer.claim}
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
function scoreboard(audits: readonly PageAudit[], t: ReportMessages): string {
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
      `<li class="tile ${level}"><span class="figure">${counted.get(level)}</span> <span class="label">${t.impacts[level]}</span></li>`,
  )

  if (tiles.length === 0) {
    tiles.push(
      `<li class="tile none"><span class="figure">0</span> <span class="label">${t.scoreboard.violations}</span></li>`,
    )
  }

  if (blind.length > 0) {
    tiles.push(
      `<li class="tile unchecked"><span class="figure">${blind.length}</span> <span class="label">${t.scoreboard.notEvaluated}</span></li>`,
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
function issues(audits: readonly PageAudit[], options: Context): string {
  const { t } = options
  const found = groupIssues(audits)
  if (found.length === 0) return ''

  const { elements, occurrences } = issueTotals(found)

  const intro =
    occurrences === elements ? t.issues.distinct(elements) : t.issues.spread(occurrences, elements)

  return `<h2 id="issues">${escapeText(t.issues.heading)}</h2>
<p class="intro">${escapeText(intro)}</p>
<ol class="issues">
${found.map((issue) => issueSection(issue, options)).join('\n')}
</ol>`
}

function issueSection(issue: ReturnType<typeof groupIssues>[number], options: Context): string {
  const { t } = options
  const impact = impactLabel(issue.impact)
  const criteria =
    issue.successCriteria.length > 0
      ? `<span class="wcag">WCAG ${escapeText(issue.successCriteria.join(' '))}</span>`
      : ''

  return `<li class="issue">
<h3><span class="badge ${impact}">${t.impacts[impact]}</span> <code>${escapeText(issue.ruleId)}</code> ${criteria}</h3>
<p class="help">${help(issue, t)}</p>
${remediationBlock(issue.ruleId, issue.elements[0]?.html, options)}
${issue.elements
  .slice(0, MAX_NODES)
  .map((element) => issueElement(element, options))
  .join('\n')}
${
  issue.elements.length > MAX_NODES
    ? `<p class="more">${t.issues.more(issue.elements.length - MAX_NODES)}</p>`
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
function remediationBlock(ruleId: string, html: string | undefined, options: Context): string {
  const remediation = remediationFor(ruleId, options.framework)
  if (remediation === undefined) return ''

  const { t } = options
  let example = html === undefined ? undefined : remediation.example?.(html)
  for (const [standIn, translated] of Object.entries(t.placeholders)) {
    example = example?.replace(standIn, () => translated)
  }

  const translated = t.rules[ruleId]
  const overlay = options.framework && t.frameworkFixes[options.framework]?.[ruleId]
  const why = translated ? escapeText(translated.why) : english(escapeText(remediation.why), t)
  const fix = translated
    ? escapeText(overlay || translated.fix)
    : english(escapeText(remediation.fix), t)

  return `<div class="remediation">
<p class="why">${why}</p>
<p class="fix"><strong>${t.issues.fix}</strong> ${fix}</p>
${example === undefined ? '' : `<pre class="suggested"><code>${escapeText(collapse(example, MAX_SNIPPET))}</code></pre>`}
</div>`
}

function issueElement(
  element: ReturnType<typeof groupIssues>[number]['elements'][number],
  options: Context,
): string {
  const { t } = options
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
${component === undefined ? '' : `<p class="written-in">${t.issues.writtenIn} <code>${escapeText(componentPath(component))}</code></p>`}
${element.selector === '' ? '' : `<p class="selector"><code>${escapeText(element.selector)}</code></p>`}
<p class="reach">${t.issues.foundOn(element.pages.length)}${
    isShared(element) ? ` <strong>${t.issues.shared}</strong>` : ''
  }</p>
${
  sources.length > 0
    ? `<p class="sources">${t.issues.source} ${sources.map((source) => `<code>${escapeText(source)}</code>`).join(', ')}</p>`
    : ''
}
<details><summary>${t.issues.pages(element.pages.length)}</summary><ul class="page-list">${list}</ul></details>
</div>`
}

/**
 * The manual check for a rule, and where to read what the criterion requires.
 *
 * Unconditional here, unlike the console report, which hides it behind a flag.
 * This document is read once by somebody deciding what to do, not printed on
 * every run by somebody who has read it before.
 */
function manualBlock(ruleId: string, finding: IncompleteFinding, t: ReportMessages): string {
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

  const translated = t.manual[ruleId]
  const check =
    translated === undefined ? english(escapeText(manual?.check ?? ''), t) : escapeText(translated)

  return [
    manual === undefined ? '' : `    <p class="manual">${check}</p>`,
    manual?.browserAnswers === true
      ? `    <p class="manual browser">${t.notEvaluated.browser}</p>`
      : '',
    links.length === 0 ? '' : `    <p class="criteria">${links.join(' · ')}</p>`,
  ]
    .filter((line) => line !== '')
    .join('\n')
}
