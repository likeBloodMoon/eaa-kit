#!/usr/bin/env node
import { enableCompileCache } from 'node:module'
import { Command, InvalidArgumentError } from 'commander'
import { DEFAULT_BASELINE_FILE } from '../audit/baseline.ts'
import { basicAuth, parseHeader } from '../audit/headers.ts'
import { DEFAULT_FAIL_ON, IMPACT_LEVELS } from '../audit/impact.ts'
import { REPORT_LANGUAGES } from '../audit/report/messages/index.ts'
import { DEFAULT_REVIEW_FILE } from '../audit/review.ts'
import {
  COUNTRIES,
  ConfigError,
  REDIRECT_MODES,
  STATEMENT_LOCALES,
  type StatementLocale,
} from '../config/define.ts'
import { isCalendarDate } from '../text.ts'
import { TOOL_VERSION } from '../version.ts'
import { OUTPUT_FORMATS, runAuditCommand } from './audit.ts'
import { runBaselineCommand } from './baseline.ts'
import type { ChecklistCommandOptions } from './checklist.ts'
import {
  type AuditFlags,
  auditDefaults,
  auditInvocation,
  type BaselineFlags,
  baselineInvocation,
  fail,
  nextStep,
  note,
} from './command.ts'
import { DIFF_FORMATS, type DiffCommandOptions, runDiffCommand } from './diff.ts'
import { CI_HOSTS, type CiHost } from './hosts.ts'
import {
  runStatementCommand,
  STATEMENT_FORMATS,
  type StatementCommandOptions,
} from './statement.ts'

/**
 * Reuse the compiled form of this tool and its dependencies between runs.
 *
 * Most of what a short audit costs is not the audit. jsdom alone is ~700 ms to
 * import on a warm page cache, and V8 pays to parse and compile it from source
 * on every single run — of a CLI somebody invokes from a build script, over and
 * over, against code that has not changed since the last time. Node can cache
 * the compiled bytecode instead, which is exactly the shape of this problem.
 *
 * Measured over ten pages: 2350 ms without, 2075 ms with. The saving is a fixed
 * cost, so it counts for most on the small sites where fixed cost is most of
 * the run.
 *
 * Best-effort by design. It is a cache: a read-only filesystem, a sandbox that
 * forbids the directory, or a Node built without the feature all mean the run
 * is a little slower, and none of them is a reason to fail an audit. Node's own
 * NODE_DISABLE_COMPILE_CACHE is honoured by the call itself.
 */
function useCompileCache(): void {
  try {
    enableCompileCache()
  } catch {
    // Slower, and correct. Nothing else changes.
  }
}

useCompileCache()

/**
 * Commander has already validated and converted every flag through the parsers
 * below, and it leaves an option nobody passed out of the object entirely — so
 * the parsed flags are the command options, and each action hands them over
 * rather than rebuilding them key by key. The two exceptions are named where
 * they occur: `--no-build`, which commander reports as `build`, and `--lang`,
 * which the statement command calls `locale`.
 */
type ChecklistFlags = Omit<ChecklistCommandOptions, 'cwd'>
type DiffFlags = Omit<DiffCommandOptions, 'cwd'>
type StatementFlags = Omit<StatementCommandOptions, 'locale' | 'cwd'> & { lang?: StatementLocale }

/**
 * A parser for a fixed set of words, listing them when the answer is not one.
 *
 * `normalise` is for `--country de`, where the accepted spelling differs from
 * what somebody types.
 */
function oneOf<const T extends readonly string[]>(
  values: T,
  normalise: (value: string) => string = (value) => value,
): (value: string) => T[number] {
  return (value) => {
    const candidate = normalise(value)
    if (!(values as readonly string[]).includes(candidate)) {
      throw new InvalidArgumentError(`expected one of ${values.join(', ')}`)
    }
    return candidate as T[number]
  }
}

/** A whole number no smaller than `min`. Depth allows 0: audit the entry page alone. */
function wholeNumber(min: number): (value: string) => number {
  return (value) => {
    const parsed = Number(value)
    if (!Number.isInteger(parsed) || parsed < min) {
      throw new InvalidArgumentError(`expected a whole number of ${min} or more`)
    }
    return parsed
  }
}

function parseDate(value: string): string {
  if (!isCalendarDate(value)) {
    throw new InvalidArgumentError('expected an ISO date, e.g. 2026-12-31')
  }
  return value
}

const parseLocale = oneOf(STATEMENT_LOCALES)
const parseCountry = oneOf(COUNTRIES, (value) => value.toUpperCase())
const parseStatementFormat = oneOf(STATEMENT_FORMATS)
const parseCiHost = oneOf(CI_HOSTS, (value) => value.toLowerCase())
const parseImpact = oneOf(IMPACT_LEVELS)
const parseFormat = oneOf(OUTPUT_FORMATS)
const parsePositive = wholeNumber(1)
const parseDepth = wholeNumber(0)
const parseConcurrency = wholeNumber(1)

/**
 * `--header` repeated, collected into a list the command turns into a record.
 *
 * Validated here so a typo stops the run before a site is crawled with a
 * malformed credential — and the error names the header rather than repeating
 * the value, because a bad `--header` is exactly the case where the value is a
 * token and the terminal is a CI log.
 */
function collectHeader(value: string, previous: string[] = []): string[] {
  try {
    parseHeader(value)
  } catch (cause) {
    throw new InvalidArgumentError(cause instanceof Error ? cause.message : String(cause))
  }
  return [...previous, value]
}

function parseBasicAuth(value: string): string {
  try {
    basicAuth(value)
  } catch (cause) {
    throw new InvalidArgumentError(cause instanceof Error ? cause.message : String(cause))
  }
  return value
}

const program = new Command()

// Commander exits 1 on usage errors; this CLI reserves 1 for "violations found"
// so that a typo in a flag can never be mistaken for a failing audit.
program.exitOverride()

program
  .name('eaa-kit')
  .description(
    'WCAG 2.2 AA auditor and EU accessibility statement generator for static sites.\n' +
      'Run it with no command to find your site, audit it and write a report.\n' +
      'Not legal advice.',
  )
  .version(TOOL_VERSION, '-v, --version')

program
  .command('audit')
  .description('Audit built HTML against WCAG 2.2 AA')
  .argument('[dir]', 'directory holding the built site (default: found automatically)')
  .option('--include <globs...>', 'glob patterns to audit, relative to dir')
  .option('--exclude <globs...>', 'glob patterns to skip')
  .option('--base-url <url>', 'audit pages under their real site URL')
  .option('--url <url>', 'audit a running site instead of a build directory')
  .option('--no-build', 'never run the project build or start its server')
  .option('--per-page', 'also list every page and its result')
  .option('--manual', 'what to check by hand for the rules this engine cannot evaluate')
  .option('--coverage', 'list every WCAG 2.2 A/AA criterion and what this run reached on it')
  .option('--allow-remote', 'allow --url to crawl a host that is not localhost')
  .option('--ignore-robots', 'crawl paths robots.txt disallows')
  .option('--sitemap <path>', 'where the site lists its pages, if not /sitemap.xml')
  .option(
    '--redirects <mode>',
    `when the URL redirects to another site: ${REDIRECT_MODES.join('|')} (default: ask)`,
    oneOf(REDIRECT_MODES),
  )
  .option('--max-pages <n>', 'stop the crawl after this many pages', parsePositive)
  .option('--max-depth <n>', 'how far from the entry URL to follow links', parseDepth)
  .option(
    '--header <header>',
    'send this header with every request, e.g. "Authorization: Bearer …". Repeatable',
    collectHeader,
  )
  .option(
    '--basic-auth <user:password>',
    'send an Authorization header for basic auth',
    parseBasicAuth,
  )
  // Neither of these carries a commander default any more. Commander writes a
  // default into the parsed options whether or not the flag was typed, and the
  // flags are merged over the config file's `audit` block — so a default here
  // would silently overrule what a project wrote down. Both still default in
  // the command itself, to the same values the help text names.
  .option(
    '--fail-on <impact>',
    `exit 1 on violations at or above this impact (${IMPACT_LEVELS.join('|')}; default: ${DEFAULT_FAIL_ON})`,
    parseImpact,
  )
  .option(
    '--format <format>',
    `output format (${OUTPUT_FORMATS.join('|')}; default: console)`,
    parseFormat,
  )
  .option('--output <path>', 'write the report to a file instead of stdout')
  .option(
    '--report-lang <lang>',
    `language of the HTML report (${REPORT_LANGUAGES.join('|')}; default: the site's, from the config)`,
    oneOf(REPORT_LANGUAGES),
  )
  .option(
    '--summary <path>',
    'also write a Markdown summary of what this run found, e.g. to $GITHUB_STEP_SUMMARY',
  )
  .option('--browser', 'audit in real Chromium, covering the rules jsdom cannot evaluate')
  .option(
    '--fast',
    'skip the rules the browserless engine cannot decide anyway, losing their element lists',
  )
  .option(
    '--concurrency <n>',
    'pages to audit at once, or 1 for none (default: from the page and core count)',
    parseConcurrency,
  )
  .option('--baseline <path>', 'accept the violations recorded in this file; fail only on new ones')
  .option('--no-cache', 'audit every page, reusing no result from an earlier run')
  .option('--review <path>', 'what a person checked, from eaa-kit checklist')
  .option('--review-max-age <days>', 'stop counting review entries older than this', parseDepth)
  .option('--config <path>', 'take defaults from this config file, otherwise it is searched for')
  .option('--watch', 'audit again whenever the build directory changes, until Ctrl-C')
  .action(async (dir: string | undefined, { watch, ...flags }: AuditFlags & { watch?: true }) => {
    const defaults = await auditDefaults({ ...(flags.config ? { config: flags.config } : {}) })
    const invocation = auditInvocation(dir, defaults, flags)
    if (!watch) {
      const { exitCode } = await runAuditCommand(invocation.dir, invocation.options)
      process.exitCode = exitCode
      return
    }

    // Refused rather than turned into a poll: a running site changes without
    // writing anything this process can see.
    if (invocation.options.url !== undefined) {
      fail('--watch watches a build directory, and --url audits a running site.', {
        command: 'eaa-kit audit ./dist --watch',
        why: 'watch the build instead, with your build directory in place of ./dist',
      })
      process.exitCode = 2
      return
    }
    const { watchAudit } = await import('./watch.ts')
    process.exitCode = await watchAudit({
      run: (directory) => runAuditCommand(directory, invocation.options),
      directory: invocation.dir,
      cwd: process.cwd(),
      // What a run writes into the directory it may be watching: the page
      // cache, and the report when --output points inside the build.
      ignore: ['.eaa-kit', ...(invocation.options.output ? [invocation.options.output] : [])],
    })
  })

// The page-selection and credential flags below repeat `audit`'s word for word,
// and stay repeated on purpose. This wiring is read in the order it prints, and
// the shared flags are contiguous here but interrupted there by four the audit
// alone has — so a helper would have to be split in three to leave `--help`
// where it was, which is more indirection than two lists of `.option` calls are
// worth. Where the two commands share meaning rather than spelling is
// `auditInvocation` and `baselineInvocation`, and that is shared.
program
  .command('baseline')
  .description('Record the violations a build already has, so later runs fail only on new ones')
  .argument('[dir]', 'directory holding the built site (default: ./dist)')
  .option('--include <globs...>', 'glob patterns to audit, relative to dir')
  .option('--exclude <globs...>', 'glob patterns to skip')
  .option('--base-url <url>', 'audit pages under their real site URL')
  .option('--url <url>', 'record a baseline from a running site instead of a directory')
  .option('--allow-remote', 'allow --url to crawl a host that is not localhost')
  .option('--ignore-robots', 'crawl paths robots.txt disallows')
  .option('--sitemap <path>', 'where the site lists its pages, if not /sitemap.xml')
  .option(
    '--redirects <mode>',
    `when the URL redirects to another site: ${REDIRECT_MODES.join('|')} (default: ask)`,
    oneOf(REDIRECT_MODES),
  )
  .option('--max-pages <n>', 'stop the crawl after this many pages', parsePositive)
  .option('--max-depth <n>', 'how far from the entry URL to follow links', parseDepth)
  .option(
    '--header <header>',
    'send this header with every request, e.g. "Authorization: Bearer …". Repeatable',
    collectHeader,
  )
  .option(
    '--basic-auth <user:password>',
    'send an Authorization header for basic auth',
    parseBasicAuth,
  )
  .option('--output <path>', `where to write it (default: ${DEFAULT_BASELINE_FILE})`)
  .option(
    '--prune',
    'remove the entries this run shows are gone, instead of recording a new baseline',
  )
  .option('--note <text>', 'recorded on every entry, for whoever reads the file')
  .option('--expires-on <date>', 'ISO date after which the entries stop suppressing', parseDate)
  .option('--browser', 'audit in real Chromium instead of jsdom')
  .option('--concurrency <n>', 'pages to audit at once, or 1 for none', parseConcurrency)
  .option('--config <path>', 'take defaults from this config file, otherwise it is searched for')
  .action(async (dir: string | undefined, flags: BaselineFlags) => {
    const defaults = await auditDefaults({ ...(flags.config ? { config: flags.config } : {}) })
    const invocation = baselineInvocation(dir, defaults, flags)
    const { exitCode } = await runBaselineCommand(invocation.dir, invocation.options)
    process.exitCode = exitCode
  })

program
  .command('checklist')
  .description('Write the manual review: the 34 WCAG criteria no automated rule can reach')
  .option('--record <path>', `where the answers live (default: ${DEFAULT_REVIEW_FILE})`)
  .option('--output <path>', 'write the worksheet here instead of stdout')
  .option('--reviewed-by <name>', 'who is carrying out the review')
  .action(async (flags: ChecklistFlags) => {
    const { runChecklistCommand } = await import('./checklist.ts')
    const { exitCode } = await runChecklistCommand(flags)
    process.exitCode = exitCode
  })

program
  .command('countries')
  .description('List the countries a statement can be written for, and what each one names')
  .option('--json', 'print the list as JSON')
  .option('--date <yyyy-mm-dd>', 'list the authorities as of this day (default: today)', parseDate)
  .action(async (flags: { json?: true; date?: string }) => {
    const { formatCountries } = await import('./countries.ts')
    const { date, ...rest } = flags
    process.stdout.write(formatCountries({ ...rest, ...(date ? { today: date } : {}) }))
  })

program
  .command('detect')
  .description('Say what an audit here would do and why, without building or starting anything')
  .argument('[dir]', 'the project to look at (default: this directory)')
  .option('--json', 'print it as JSON, for tools and bug reports')
  .action(async (dir: string | undefined, flags: { json?: true }) => {
    const { runDetectCommand } = await import('./detect.ts')
    process.stdout.write(await runDetectCommand(dir, flags))
  })

program
  .command('doctor')
  .description('Check everything this needs to work here, and say how to fix what is missing')
  .argument('[dir]', 'the project to check (default: this directory)')
  .action(async (dir: string | undefined) => {
    const { formatDoctor, runDoctor } = await import('./doctor.ts')
    const { resolve } = await import('node:path')
    const result = await runDoctor(resolve(dir ?? '.'))
    process.stdout.write(formatDoctor(result))
    process.exitCode = result.exitCode
  })

program
  .command('diff')
  .description('Compare two JSON reports: what a change made worse, and what it fixed')
  .argument('<before>', 'JSON report from before the change')
  .argument('<after>', 'JSON report from after it')
  .option('--format <format>', `output format (${DIFF_FORMATS.join('|')})`, oneOf(DIFF_FORMATS))
  .option('--output <path>', 'write the diff here instead of stdout')
  .option(
    '--fail-on <impact>',
    `exit 1 on NEW violations at or above this impact (${IMPACT_LEVELS.join('|')})`,
    parseImpact,
    DEFAULT_FAIL_ON,
  )
  .action(async (before: string, after: string, flags: DiffFlags) => {
    const { exitCode } = await runDiffCommand(before, after, flags)
    process.exitCode = exitCode
  })

program
  .command('init')
  .description('Write an eaa.config.json to generate statements from')
  .option('--output <path>', 'write here instead of eaa.config.json')
  .option('--force', 'overwrite a config that is already there')
  .option('-y, --yes', 'take every default without asking')
  .option('--no-ci', 'never offer a CI pipeline')
  .option(
    '--ci <host>',
    `CI to write a pipeline for (${CI_HOSTS.join('|')}; default: from the git remote)`,
    parseCiHost,
  )
  .option('--no-baseline', 'never offer to record a baseline')
  .action(
    async (flags: {
      output?: string
      force?: true
      yes?: true
      ci: boolean | CiHost
      baseline: boolean
    }) => {
      const { ci: ciFlag, baseline, ...rest } = flags
      // --ci <host> and --no-ci share commander's `ci` key.
      const ci = ciFlag !== false
      const ciHost = typeof ciFlag === 'string' ? ciFlag : undefined
      const { runInitCommand } = await import('./init.ts')
      // Commander sets both to true unless the --no- form was typed, and true
      // means "ask", which is what init does anyway.
      const { exitCode } = await runInitCommand({
        ...rest,
        ...(ci ? {} : { ci: false as const }),
        ...(ciHost === undefined ? {} : { ciHost }),
        ...(baseline ? {} : { baseline: false as const }),
      })
      process.exitCode = exitCode
    },
  )

program
  .command('statement')
  .description('Generate an EU accessibility statement from eaa.config')
  .option('--config <path>', 'path to the config file, otherwise it is searched for')
  .option('--lang <locale>', `statement language (${STATEMENT_LOCALES.join('|')})`, parseLocale)
  .option(
    '--country <code>',
    `override the country template (${COUNTRIES.join('|')})`,
    parseCountry,
  )
  .option('--audit <path>', 'list the barriers from an eaa-kit audit --format json report')
  .option(
    '--review <path>',
    'say how many criteria a person checked, and check the conformance claim against them',
  )
  .option(
    '--format <format>',
    `output format (${STATEMENT_FORMATS.join('|')}), otherwise from the --output extension`,
    parseStatementFormat,
  )
  .option('--output <path>', 'write the statement to a file instead of stdout')
  .option(
    '--date <yyyy-mm-dd>',
    'generate as of this day, which decides a supervisor the law has scheduled to change (default: today)',
    parseDate,
  )
  .action(async (flags: StatementFlags) => {
    const { lang, ...options } = flags
    const { exitCode } = await runStatementCommand({
      ...options,
      ...(lang === undefined ? {} : { locale: lang }),
    })
    process.exitCode = exitCode
  })

try {
  // `eaa-kit` on its own: the first thing anybody types, so it does the useful
  // thing rather than printing the help and exiting 2. Decided before commander
  // sees the arguments, rather than as a program action, because an action on
  // the program turns `eaa-kit adit` into "too many arguments" instead of
  // "unknown command, did you mean audit?".
  if (process.argv.length <= 2) {
    const { runFirstRun } = await import('./start.ts')
    process.exitCode = (await runFirstRun()).exitCode
  } else {
    await program.parseAsync(process.argv)
  }
} catch (cause) {
  // A config file that exists and cannot be read: the same report `statement`
  // gives, since it is the same file and the same mistake.
  if (cause instanceof ConfigError) {
    fail(cause.message)
    for (const issue of cause.issues) note(`  ${issue}`)
    if (cause.next !== undefined) nextStep(cause.next)
    process.exitCode = 2
    // Commander's own errors carry an exitCode; this one does not, and the
    // branch below would print a stack trace for a typo in a config file.
    process.exit(2)
  }

  // --help and --version land here too, with exitCode 0; everything else is a
  // usage error, which this CLI reports as 2.
  const error = cause as { exitCode?: number; message?: string; code?: string }
  if (typeof error.exitCode === 'number') {
    process.exitCode = error.exitCode === 0 ? 0 : 2
    // Commander has printed what was wrong. What it does not say is where the
    // right spelling is, which for a mistyped flag is that command's help.
    // An unknown command is left alone: commander already suggests the
    // nearest one, and a second suggestion would compete with it.
    if (error.exitCode !== 0 && error.code !== 'commander.unknownCommand') {
      const typed = process.argv[2]
      const known = program.commands.find((command) => command.name() === typed)
      nextStep(
        // A country nobody has written a statement for has its own list.
        error.message?.includes("'--country") === true
          ? { command: 'eaa-kit countries', why: 'the countries a statement can be written for' }
          : known === undefined
            ? { command: 'eaa-kit --help', why: 'the commands, and what each one does' }
            : { command: `eaa-kit ${known.name()} --help`, why: 'every flag it takes' },
      )
    }
  } else {
    process.stderr.write(`${cause instanceof Error ? cause.stack : String(cause)}\n`)
    process.exitCode = 2
  }
}
