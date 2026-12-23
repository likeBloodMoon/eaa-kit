# Library API

`audit()` runs the audit command as a function. It is for tools that build on eaa-kit, such
as [euready](https://github.com/likeBloodMoon/euready), and for scripts that want the
verdict without spawning the CLI and parsing its output.

```bash
pnpm add -D eaa-kit
```

```ts
import { audit } from 'eaa-kit'

const result = await audit({ cwd: '/path/to/project' })

switch (result.outcome) {
  case 'pass':        // exit 0: every page audited, nothing at or above failOn
  case 'fail':        // exit 1: result.report.summary.failing violations
    console.log(result.report.summary)
    break
  case 'errored':     // exit 2: a report, but some pages could not be audited
  case 'not-audited': // exit 2: nothing was audited, and no report
    console.error(result.problem?.message)
    for (const step of result.problem?.next ?? []) console.error(`  → ${step.command}`)
}
```

It runs the same code as `eaa-kit audit --format json`, with the same defaults from the
project's `eaa.config`. Importing `eaa-kit` loads neither jsdom nor axe-core. `audit()`
imports them the first time it is called.

## What it returns

| Field | Meaning |
| --- | --- |
| `outcome` | `pass`, `fail`, `errored` or `not-audited`, below |
| `exitCode` | What `eaa-kit audit` would have exited with: 0, 1 or 2 |
| `report` | The JSON report, exactly as `--format json` writes it ([format](reports.md#json-report-format)). Absent when `not-audited` |
| `problem` | For `errored` and `not-audited`: the first error, or else the first warning, with the commands that fix it in `next` |
| `messages` | Everything the run said, in order: `{ level, text, next? }`, where `level` is `info`, `warning`, `error` or `advice` |

The four outcomes:

- **`pass`.** Every collected page was audited, and none has a violation at or above
  `failOn`. That is not conformance: automated rules reach a minority of WCAG, which
  `report.coverage` spells out. `report.completeness.complete` says whether every page
  there is was reached, which a crawl stopped at `maxPages` was not.
- **`fail`.** Violations at or above `failOn`. `report.summary.failing` counts them.
- **`errored`.** There is a report, but `report.summary.pagesNotAudited` pages could not be
  audited, so the run has no verdict on them, whatever it found on the rest.
- **`not-audited`.** Nothing was audited and there is no report. No build was found, the
  browser is not installed, or a baseline or config file could not be read. `problem` says
  which, and what to run.

A bug in eaa-kit itself still throws, so it is not mistaken for a problem with the project.

## Options

Every option is optional.

| Option | Default | Meaning |
| --- | --- | --- |
| `cwd` | `process.cwd()` | The project. Relative paths start here |
| `directory` | found automatically | The build directory. Without it the build output is found the way `eaa-kit audit` finds it |
| `url` | | Audit a running site instead. The crawl options `allowRemote`, `ignoreRobots`, `sitemap`, `maxPages`, `maxDepth` and `redirects` apply |
| `config` | searched for | A path to the config file, or `false` to ignore any |
| `build` | **`false`** | Run the project's build, or start its server, when nothing is built. Off here, unlike in the CLI: a tool calling this function is rarely the one to decide to run somebody's build. With it off, an unbuilt project comes back `not-audited`, with the build command in `problem.next` |
| `failOn` | `'serious'` | Lowest impact that makes the outcome `fail` |
| `include`, `exclude` | | Glob patterns, relative to the directory |
| `baseUrl` | | Audit pages under their real URL |
| `browser` | `false` | Audit in real Chromium. Needs the `playwright` peer and its browser |
| `fast` | `false` | Skip the rules the browserless engine cannot decide |
| `concurrency` | from the machine | Worker threads, or 1 for none |
| `baseline` | | A baseline file; what it accepts does not fail the run |
| `review`, `reviewMaxAge` | | A review record from `eaa-kit checklist` |
| `cache` | `true` | `false` audits every page, reusing nothing |
| `timeoutMs` | | Per-page and per-request timeout |
| `headers` | | Request headers for a site behind a login. Sent only to the audited site, never written into the report |
| `confirm` | answers no | Asked when `url` redirects to another site and `redirects` is `ask` |
| `htmlReport`, `summary` | | Also write the HTML report or the Markdown summary to these paths |
| `reportLang` | the site's | The HTML report's language: `en`, `de`, `fr`, `nl`, `es` or `it`. Without it, `site.locale` in the config decides |
| `onMessage` | | Called with each message as it is said, to show progress |

A config file's `format` and `output` are ignored: the report always comes back in
`report`. Nothing is written to stdout or stderr. Two audits can run at once in one
process, and each gets only its own messages.

## Spawning the CLI instead

A tool that cannot import eaa-kit, because it runs it with `npx` for instance, gets the
same verdict from the CLI. Read the exit code first, then the report:

- exit 0 or 1, with the JSON report on stdout: `summary.outcome` is `pass` or `fail`;
- exit 2 with a report on stdout: `summary.outcome` is `errored`;
- exit 2 with nothing on stdout: nothing was audited, and stderr says why.

`summary.outcome` is new in 0.12.0. For an older report, derive it: `pagesNotAudited`
above zero is `errored`, then `failing` above zero is `fail`, and anything else is `pass`.
