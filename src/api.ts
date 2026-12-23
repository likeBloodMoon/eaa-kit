import type { ImpactLevel } from './audit/impact.ts'
import type { JsonReport } from './audit/report/json.ts'
import type { ReportLanguage } from './audit/report/messages/index.ts'
import type { CommandMessage } from './cli/command.ts'
import type { RedirectMode } from './config/define.ts'
import type { NextStep } from './next.ts'

/**
 * `audit()`: the audit command as a function, for tools that build on eaa-kit.
 *
 * Before this, a tool that wanted a WCAG verdict had one way to get it: spawn
 * `eaa-kit audit --format json`, parse stdout, and guess from the first line of
 * stderr why stdout was empty when it was. That loses the one thing such a tool
 * most needs to tell its own user — the difference between "audited, clean",
 * "audited, but some pages could not be", and "nothing was audited, and here is
 * the command that fixes it".
 *
 * This runs the same code the CLI runs, with the same defaults from the
 * project's config file, and hands back the JSON report and an outcome instead
 * of printing them. Nothing is written to the caller's stdout or stderr.
 *
 * Everything heavy is imported inside the function, so importing `eaa-kit` for
 * `defineConfig` still costs nothing.
 */

export interface AuditOptions {
  /**
   * The build directory to audit, relative to `cwd`. Leave it out to have the
   * project's build output found the way `eaa-kit audit` finds it, or from the
   * config file's `audit.dir`.
   */
  directory?: string
  /** Audit a running site instead of a directory. */
  url?: string
  /** Where the project is. Defaults to `process.cwd()`. */
  cwd?: string
  /**
   * Read defaults from the project's `eaa.config` `audit` block, as the CLI
   * does. A path names the file; `false` ignores any config file. Defaults to
   * searching for one in `cwd`.
   */
  config?: string | false
  include?: string[]
  exclude?: string[]
  baseUrl?: string
  /** Lowest impact that makes the outcome `fail`. Defaults to `serious`. */
  failOn?: ImpactLevel
  /** Audit in real Chromium. Needs the `playwright` peer and its browser. */
  browser?: boolean
  /** Skip the rules the browserless engine cannot decide. No effect with `browser`. */
  fast?: boolean
  concurrency?: number
  /** A baseline file; violations it accounts for do not fail the run. */
  baseline?: string
  /** A review record, from `eaa-kit checklist`. */
  review?: string
  reviewMaxAge?: number
  /**
   * Run the project's build, or start its server, when there is nothing built
   * to audit.
   *
   * **Off by default here**, unlike in the CLI. Running somebody's build is a
   * decision for the person, and a tool calling this function is rarely in a
   * position to make it for them. With it off, a project with nothing built
   * comes back `not-audited`, with the command that builds it.
   */
  build?: boolean
  /** False audits every page, reusing nothing from the page cache. */
  cache?: boolean
  /** Per-page and per-request timeout, in milliseconds. */
  timeoutMs?: number
  /** Crawl options, used with `url`. */
  allowRemote?: boolean
  ignoreRobots?: boolean
  sitemap?: string
  maxPages?: number
  maxDepth?: number
  /**
   * What to do when `url` redirects to another site. `ask` calls `confirm`,
   * which by default answers no: a function has no terminal to ask on.
   */
  redirects?: RedirectMode
  confirm?: (question: string) => Promise<boolean>
  /**
   * Extra request headers for a site behind a login. Sent only to the audited
   * site, and never written into the report.
   */
  headers?: Record<string, string>
  /** Also write the HTML report to this path. */
  htmlReport?: string
  /**
   * The HTML report's language. Without it, `site.locale` in the config decides,
   * where the report has been written in that language, and English otherwise.
   */
  reportLang?: ReportLanguage
  /** Also write the Markdown summary to this path. */
  summary?: string
  /** Called with each progress line and diagnostic as it happens. */
  onMessage?: (message: AuditMessage) => void
}

/** A line of progress or a diagnostic, as the CLI would have printed it. */
export type AuditMessage = CommandMessage

/**
 * How the run ended. The same four states the exit codes encode, with exit 2
 * split in two, because a tool reporting on someone else's project has to say
 * which one happened:
 *
 * - `pass`: every page was audited and none fails `failOn`. Exit 0. Not a
 *   statement of conformance: automated rules reach a minority of WCAG, and
 *   `report.completeness` says whether every page there is was reached.
 * - `fail`: violations at or above `failOn`. Exit 1.
 * - `errored`: a report was produced, but some pages could not be audited.
 *   Exit 2. `report` is there and `report.summary.pagesNotAudited` counts them.
 * - `not-audited`: nothing was audited — no build found, a browser missing, a
 *   baseline that could not be read. Exit 2, no report, and `problem` says why.
 */
export type AuditOutcome = 'pass' | 'fail' | 'errored' | 'not-audited'

export interface AuditResult {
  outcome: AuditOutcome
  /** What `eaa-kit audit` would have exited with: 0, 1 or 2. */
  exitCode: 0 | 1 | 2
  /** The JSON report, exactly as `--format json` writes it. Absent when `not-audited`. */
  report?: JsonReport
  /**
   * Why the run did not reach a verdict on everything, when it did not: the
   * first error, or failing that the first warning, the run reported.
   */
  problem?: { message: string; next?: NextStep[] }
  /** Everything the run said, in order. */
  messages: AuditMessage[]
}

export async function audit(options: AuditOptions = {}): Promise<AuditResult> {
  const { captured, auditDefaults, auditInvocation } = await import('./cli/command.ts')
  const { runAuditCommand } = await import('./cli/audit.ts')
  const { ConfigError } = await import('./config/define.ts')

  const into = {
    messages: [] as AuditMessage[],
    stdout: '',
    ...(options.onMessage ? { onMessage: options.onMessage } : {}),
  }
  const cwd = options.cwd ?? process.cwd()

  let exitCode: number
  try {
    exitCode = await captured(into, async () => {
      const defaults =
        options.config === false
          ? {}
          : await auditDefaults({
              cwd,
              ...(typeof options.config === 'string' ? { config: options.config } : {}),
            })
      const { dir, options: merged } = auditInvocation(options.directory, defaults, {
        ...flagsFrom(options),
        // The two negated options, in the form auditInvocation reads them.
        build: options.build === true,
        ...(options.cache === false ? { cache: false } : {}),
      })
      // Whatever the config file asks for, the report comes back here: it is
      // the point of calling this. Files the caller named are still written.
      const { output: _output, ...rest } = merged
      const { exitCode } = await runAuditCommand(dir, {
        ...rest,
        format: 'json',
        cwd,
        ...(options.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs }),
        ...(options.headers === undefined ? {} : { headers: options.headers }),
        confirm: options.confirm ?? (async () => false),
      })
      return exitCode
    })
  } catch (cause) {
    // The CLI prints these and exits 2; a library returns them. Anything else is
    // a bug in eaa-kit, and is thrown so it is seen rather than turned into an
    // outcome that looks like the caller's project's fault.
    if (!(cause instanceof ConfigError)) throw cause
    const message = [cause.message, ...cause.issues.map((issue) => `  ${issue}`)].join('\n')
    into.messages.push({
      level: 'error',
      text: message,
      ...(cause.next === undefined ? {} : { next: [cause.next] }),
    })
    exitCode = 2
  }

  const report = into.stdout.trim() === '' ? undefined : (JSON.parse(into.stdout) as JsonReport)
  const code = exitCode === 0 || exitCode === 1 ? exitCode : 2
  const outcome: AuditOutcome =
    report === undefined ? 'not-audited' : code === 2 ? 'errored' : code === 1 ? 'fail' : 'pass'

  const said =
    into.messages.find((m) => m.level === 'error') ??
    into.messages.find((m) => m.level === 'warning')
  return {
    outcome,
    exitCode: report === undefined ? 2 : code,
    ...(report === undefined ? {} : { report }),
    ...(outcome === 'pass' || outcome === 'fail' || said === undefined
      ? {}
      : { problem: { message: said.text, ...(said.next ? { next: said.next } : {}) } }),
    messages: into.messages,
  }
}

/** The options that mean the same thing as the CLI flag of the same name. */
function flagsFrom(options: AuditOptions) {
  const keys = [
    'include',
    'exclude',
    'baseUrl',
    'url',
    'failOn',
    'browser',
    'fast',
    'concurrency',
    'baseline',
    'review',
    'reviewMaxAge',
    'allowRemote',
    'ignoreRobots',
    'sitemap',
    'maxPages',
    'maxDepth',
    'redirects',
    'htmlReport',
    'reportLang',
    'summary',
  ] as const
  const flags: Record<string, unknown> = {}
  for (const key of keys) if (options[key] !== undefined) flags[key] = options[key]
  return flags
}
