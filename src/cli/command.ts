import { AsyncLocalStorage } from 'node:async_hooks'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import pc from 'picocolors'
import type { CollectedPage } from '../audit/collect.ts'
import { requestHeaders } from '../audit/headers.ts'
import type { PageAudit } from '../audit/runners/jsdom.ts'
import type { AuditConfig } from '../config/define.ts'
import { type NextStep, nextStepOf } from '../next.ts'
import type { AuditCommandOptions } from './audit.ts'
import type { BaselineCommandOptions } from './baseline.ts'

/**
 * What every command does around the audit itself: say what is happening, run
 * the engine, and put the document somewhere.
 *
 * `audit` and `baseline` are siblings — one reports what a run found and the
 * other writes it down — so they take the same flags, choose between the same
 * two engines and fail on the same setup problems. Keeping that in one place is
 * what stops the two commands drifting into disagreeing about what a run is.
 */

/**
 * One line a command said while it ran, as the library API hands it back.
 *
 * `info` is progress, `warning` and `error` are what the CLI prefixes with
 * those words, and `advice` is what it prints in yellow without a prefix.
 */
export interface CommandMessage {
  level: 'info' | 'warning' | 'error' | 'advice'
  text: string
  /**
   * The commands that get past it, when there are any: usually one, and one per
   * site when a monorepo leaves the choice of site to the reader.
   */
  next?: NextStep[]
}

/**
 * Where a command's output goes when it is not the terminal.
 *
 * The library API runs the same code the CLI does, and a function that writes
 * to its caller's stderr is not a library: somebody embedding eaa-kit in their
 * own tool gets progress lines in the middle of theirs. AsyncLocalStorage rather
 * than a module variable, so two audits started side by side in one process
 * each collect their own lines and neither one's report lands in the other.
 */
export interface CommandCapture {
  messages: CommandMessage[]
  /** What the command would have written to stdout. */
  stdout: string
  /** Called with each message as it is said, for a caller showing progress. */
  onMessage?: (message: CommandMessage) => void
}

const capture = new AsyncLocalStorage<CommandCapture>()

/** Run `work` with everything it says collected into `into` instead of printed. */
export function captured<T>(into: CommandCapture, work: () => Promise<T>): Promise<T> {
  return capture.run(into, work)
}

/** Records a message when output is being captured. False means print it. */
function record(message: CommandMessage): boolean {
  const into = capture.getStore()
  if (into === undefined) return false
  into.messages.push(message)
  into.onMessage?.(message)
  return true
}

/** Progress and diagnostics go to stderr, so the report can be piped away. */
export function note(message: string): void {
  if (record({ level: 'info', text: message })) return
  process.stderr.write(pc.dim(`${message}\n`))
}

export function warn(message: string): void {
  if (record({ level: 'warning', text: message })) return
  process.stderr.write(`${pc.yellow('warning')} ${message}\n`)
}

export function fail(message: string, next?: NextStep): void {
  if (record({ level: 'error', text: message, ...(next === undefined ? {} : { next: [next] }) }))
    return
  process.stderr.write(`${pc.red('error')} ${message}\n`)
  if (next !== undefined) nextStep(next)
}

/**
 * An error a command stops on: its message, then the command that fixes it
 * when the error carries one.
 */
export function failWith(cause: Error): void {
  fail(cause.message, nextStepOf(cause))
}

/**
 * The line under an error that says what to type.
 *
 * Captured, it is attached to the last warning or error, which is the one it
 * belongs to — an explanatory note can sit between the two — so a caller
 * reading the messages does not have to pair them up.
 */
export function nextStep(next: NextStep): void {
  const into = capture.getStore()
  if (into !== undefined) {
    const owner = into.messages.findLast((m) => m.level === 'warning' || m.level === 'error')
    if (owner === undefined) record({ level: 'info', text: next.command, next: [next] })
    else owner.next = [...(owner.next ?? []), next]
    return
  }
  process.stderr.write(`  ${pc.cyan('→')} ${pc.bold(next.command)}  ${pc.dim(next.why)}\n`)
}

/**
 * Advice the reader should not miss, without the `warning` prefix: nothing has
 * gone wrong, but what happens next is theirs to get right.
 */
export function advise(message: string): void {
  if (record({ level: 'advice', text: message })) return
  process.stderr.write(pc.yellow(`${message}\n`))
}

export interface EngineOptions {
  cwd: string
  baseUrl?: string
  timeoutMs?: number
  /** Audit in real Chromium instead of jsdom. Needs the playwright peer. */
  browser?: boolean
  /**
   * Skip the rules the browserless engine cannot decide rather than running
   * them and discarding the answer. No effect under `--browser`, which can
   * decide them.
   */
  fast?: boolean
  /**
   * Pages audited at once: worker threads for the browserless engine, open
   * tabs for the browser one. 1 turns both off.
   */
  concurrency?: number
  /** Build directory to serve the pages from, or undefined for crawled pages. */
  directory?: string
  /**
   * Extra request headers. The browserless engine never fetches, so these
   * matter to the crawl that collected the pages and to the browser, which
   * navigates to each URL itself.
   */
  headers?: Record<string, string>
}

/**
 * Audit the pages with whichever engine was asked for.
 *
 * Returns undefined when the browser was asked for and is not usable, having
 * already said so: Playwright missing is a setup problem with a specific fix,
 * not a crash, and both commands turn it into exit 2.
 */
export async function runEngine(
  pages: readonly CollectedPage[],
  options: EngineOptions,
): Promise<PageAudit[] | undefined> {
  const runnerOptions = {
    // The audited project, so the browser runner resolves Playwright from
    // there rather than from wherever npx unpacked this package.
    cwd: options.cwd,
    ...(options.baseUrl === undefined ? {} : { baseUrl: options.baseUrl }),
    ...(options.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs }),
  }

  if (!options.browser) {
    const { runPooledAudit } = await import('../audit/runners/pool.ts')
    return runPooledAudit(pages, {
      ...runnerOptions,
      ...(options.fast ? { fast: true } : {}),
      ...(options.concurrency === undefined ? {} : { concurrency: options.concurrency }),
    })
  }

  const { BrowserUnavailableError, runBrowserAudit } = await import(
    '../audit/runners/playwright.ts'
  )
  try {
    return await runBrowserAudit(options.directory, pages, {
      ...runnerOptions,
      ...(options.concurrency === undefined ? {} : { concurrency: options.concurrency }),
      // Only the browser navigates for itself; the pooled engine audits markup
      // the crawl has already fetched, with these headers, and never asks for
      // anything of its own.
      ...(options.headers === undefined ? {} : { headers: options.headers }),
    })
  } catch (cause) {
    if (cause instanceof BrowserUnavailableError) {
      failWith(cause)
      return undefined
    }
    throw cause
  }
}

/**
 * Write a document to `output`, or to stdout when there is none. Parent
 * directories are created, since a report path in CI usually names one that is
 * not there yet.
 */
export async function emitDocument(
  body: string,
  output: string | undefined,
  cwd: string,
): Promise<void> {
  if (output === undefined) {
    const into = capture.getStore()
    if (into === undefined) process.stdout.write(body)
    else into.stdout += body
    return
  }
  const target = path.resolve(cwd, output)
  await mkdir(path.dirname(target), { recursive: true })
  await writeFile(target, body, 'utf8')
}

/**
 * Audit defaults from the project's config file.
 *
 * `audit` and `baseline` are run from a build script over and over with the
 * same six flags, and the flags are the only place to say them: the config file
 * has existed since 0.2 and served the statement alone. An `audit` block there
 * is that list written once.
 *
 * Everything it returns is a default. The flags are merged over it by the
 * caller, because the file is the project's usual answer and a flag is somebody
 * asking for something else on this run.
 *
 * No config file at all is not an error, unlike for `statement`: this command
 * has always run against projects that have never heard of one. A file that
 * exists and cannot be read is exit 2 — it was written to be used, and running
 * on different settings than it names would be worse than stopping.
 */
export async function auditDefaults(
  options: {
    cwd?: string
    /** Explicit path, skipping the search. */
    config?: string
  } = {},
): Promise<AuditConfig> {
  // Imported here so that a run with no config file, and `--help`, never load
  // the module that reads one.
  const { loadAuditConfig } = await import('../config/load.ts')

  const loaded = await loadAuditConfig({
    ...(options.cwd ? { cwd: options.cwd } : {}),
    ...(options.config ? { path: options.config } : {}),
  })

  if (!loaded) return {}
  const { audit, siteLocale } = loaded
  if (audit) note(`Defaults from ${path.basename(loaded.path)}`)

  // The report goes to whoever owns the site, so it is written in the site's
  // language unless the project asked for another.
  const { reportLanguage } = await import('../audit/report/messages/index.ts')
  const language = siteLocale === undefined ? undefined : reportLanguage(siteLocale)
  return { ...(language === undefined ? {} : { reportLang: language }), ...audit }
}

/**
 * What the audit command was asked to do, from the config file and the flags.
 *
 * A function rather than four lines in the action, because the precedence is
 * the whole feature and the actions are the one part of this CLI a test cannot
 * call: commander owns them.
 */
export type AuditFlags = Omit<
  AuditCommandOptions,
  'noBuild' | 'noCache' | 'cwd' | 'timeoutMs' | 'headers'
> & {
  /** `--header`, repeated. Turned into `headers` by the invocation below. */
  header?: string[]
  /** `--basic-auth user:password`, which becomes an Authorization header. */
  basicAuth?: string
  /** commander's form of `--no-build`: true unless somebody typed the flag. */
  build?: boolean
  /** commander's form of `--no-cache`, and read the same way. */
  cache?: boolean
  /** Where to read defaults from. Consumed before this point. */
  config?: string
}

export function auditInvocation(
  dir: string | undefined,
  defaults: AuditConfig,
  flags: AuditFlags,
): { dir: string | undefined; options: AuditCommandOptions } {
  const { build, cache, config: _config, header, basicAuth, ...typed } = flags
  // `headers` is dropped from the config side rather than merely absent from
  // the schema: the rule is that a credential never comes out of a committed
  // file, and a rule worth having is worth holding here as well as there.
  const {
    dir: configDir,
    build: configBuild,
    cache: configCache,
    headers: _fromFile,
    ...fromConfig
  } = defaults as AuditConfig & { headers?: never }
  const headers = requestHeaders({
    ...(header ? { header } : {}),
    ...(basicAuth ? { basicAuth } : {}),
  })

  return {
    // The positional argument wins, and neither one given still means "work it
    // out from the project", as it always has.
    dir: dir ?? configDir,
    options: {
      ...fromConfig,
      ...typed,
      // `--no-build` reaches commander as build: true when nobody typed it, so
      // it cannot be merged like the rest. Either source asking for no build is
      // asking for no build.
      ...(build === false || configBuild === false ? { noBuild: true } : {}),
      // The same shape as `--no-build`, and read the same way from either side.
      ...(cache === false || configCache === false ? { noCache: true } : {}),
      // Two flags, one record. There is deliberately no config key behind this:
      // eaa.config is committed, and a credential in it is a credential in the
      // repository.
      ...(headers === undefined ? {} : { headers }),
    },
  }
}

export type BaselineFlags = Omit<BaselineCommandOptions, 'cwd' | 'timeoutMs' | 'headers'> & {
  config?: string
  header?: string[]
  basicAuth?: string
}

/**
 * The same, for `baseline`, which reads the defaults that mean the same thing
 * to it.
 *
 * Deliberately a subset. `output` names where the report goes for one command
 * and where the baseline goes for the other, so carrying it across would write
 * a baseline over the path somebody set aside for a report; `format`, `failOn`
 * and `baseline` all describe a verdict this command does not reach.
 */
export function baselineInvocation(
  dir: string | undefined,
  defaults: AuditConfig,
  flags: BaselineFlags,
): { dir: string; options: BaselineCommandOptions } {
  const { config: _config, header, basicAuth, ...typed } = flags
  const headers = requestHeaders({
    ...(header ? { header } : {}),
    ...(basicAuth ? { basicAuth } : {}),
  })

  return {
    // This command has no auto-detection, so something has to be named: the
    // argument, then the config file, then the directory most builds write to.
    dir: dir ?? defaults.dir ?? './dist',
    options: {
      ...baselineDefaults(defaults),
      ...typed,
      ...(headers === undefined ? {} : { headers }),
    },
  }
}

function baselineDefaults(config: AuditConfig) {
  // The same list as ever, and deliberately without `headers`: see
  // auditInvocation.
  return pick(config, [
    'include',
    'exclude',
    'baseUrl',
    'url',
    'allowRemote',
    'ignoreRobots',
    'sitemap',
    'redirects',
    'maxPages',
    'maxDepth',
    'browser',
    'concurrency',
  ])
}

/** Copies the keys that are actually set, so nothing spreads an undefined over a real value. */
function pick<T extends object, K extends keyof T>(source: T, keys: readonly K[]): Pick<T, K> {
  const out: Partial<Pick<T, K>> = {}
  for (const key of keys) {
    if (source[key] !== undefined) out[key] = source[key]
  }
  return out as Pick<T, K>
}
