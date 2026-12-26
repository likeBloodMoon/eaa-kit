# Changelog

Notable changes to eaa-kit. The format follows [Keep a
Changelog](https://keepachangelog.com/en/1.1.0/), and this project follows [semantic
versioning](https://semver.org/spec/v2.0.0.html).

Two contracts have version numbers of their own and are called out here whenever they
move: the JSON report's `schemaVersion` and the baseline file's. Both are bumped only when
a field is removed, renamed, or changes meaning — new fields may appear without one, so
consumers must ignore what they do not recognise.

## 0.13.0 — 2026-12-26

Your language: the HTML report in six languages, and statements checked against the law
again. 0.12.0 was never published to npm, so an upgrade from 0.11.1 brings its changes too.

### Added

- **The HTML report in the site's language**: German, French, Dutch, Spanish and Italian,
  besides English. It follows `site.locale` in the config, so a project whose config says
  `de-AT` now gets a German report where it used to get an English one. `--report-lang`,
  `audit.reportLang` in the config and `reportLang` in the library API ask for a language by
  name; `--report-lang en` brings the English report back, and its text has not changed.
  Everything this project writes is translated, down to the advice for each rule and the
  checks to do by hand. What it did not write stays in English, marked as English. The
  translations have not been reviewed by native speakers yet. The console, JSON, SARIF and
  Markdown reports are unchanged.

### Fixed

- **The French statement named the wrong law.** It said Ordonnance n° 2023-859 transposes
  the European Accessibility Act. Article L. 412-13 of the Code de la consommation does. It
  also left out the DGCCRF, which takes reports about online shops through SignalConso.
  Regenerate a French statement made with an earlier version.
- **The Italian statement was out of date**: since 28 June 2025, private providers above
  €500 million no longer file AgID's yearly declaration for services d.lgs. 82/2022 covers.
- **The German and Austrian statements** give the current web addresses of the MLBF and the
  Sozialministeriumservice.
- **The Spanish and Dutch statements** describe who supervises what as the law does.
  All seven original countries were checked for this; [the citations](docs/citations.md) now
  cover all fifteen.
- **The Swedish statement links the new supervisor.** Digitaliseringsmyndigheten replaces
  Post- och telestyrelsen on 1 January 2027 and has now published its web address, so a
  statement generated from that day on gives it.
- **A report saved in the project is no longer read as source.** It quotes the failing
  elements, so the next audit could name `report.html` as the file to fix, or find two
  candidates and name neither. eaa-kit's own reports and statements are now skipped.
- **`doctor` no longer says it twice.** A project with nothing to audit was reported as
  "nothing to audit: an audit would do nothing: …". It now reads "nothing to audit: …", or
  "nothing to audit yet: build the site with … first" when a build would fix it.
- **The packaged-install check ignores `NODE_PATH`.** On a machine with a global
  Playwright, "no Playwright at all" was given that one and failed. The check now tests
  the project it set up rather than whatever the machine has installed.

### Changed

- The comments in `diff` now describe what it does: an entry is an element on one page, so
  a violation that moved pages shows as added on the new page. The behaviour is unchanged;
  the old comment said a moved violation counted as the same one.
- Lint clean-up (literal keys, unused imports) and the Biome schema matched to the
  installed CLI. No change in behaviour.

## 0.12.0 — 2026-12-19

It plugs in: eaa-kit as a function for the tools built on it, and a report that says how
the run ended.

### Added

- **`audit()`, a library API.** `import { audit } from 'eaa-kit'` runs the audit command
  as a function and returns the JSON report with an outcome: `pass`, `fail`, `errored`
  (some pages could not be audited) or `not-audited` (nothing was, and `problem` says why,
  with the command that fixes it). It prints nothing, reads the project's `eaa.config` as
  the CLI does, and never runs the project's build unless `build: true` is passed. Tools
  that spawned the CLI and parsed its stdout, such as euready, could not tell "nothing was
  built" from any other empty stdout. See [the library API](docs/api.md). The JSON report
  types are exported with it.
- **`summary.outcome` in the JSON report**: `pass`, `fail` or `errored`, the exit code in
  words. A program reading the report no longer has to know that a page nobody could audit
  makes the run exit 2 even when nothing else failed. `schemaVersion` stays at 2, since
  the field is new.

### Fixed

- `eaa-kit audit --no-build` in a project with nothing built names the build it skipped,
  as the command to run (`pnpm run build`), where it used to stop at a paragraph.
- With no directory given and nothing built, the warning no longer says "./dist does not
  exist". Nobody named `./dist`, and in a Next.js project it sent people looking for a
  directory Next.js never writes. It now says it found no built HTML, then where this
  framework writes.
- The HTML report's three count tiles line up again. A general list rule pushed every tile
  after the first half a line down.

### Changed

- jsdom 31, which reads computed styles and matches selectors faster on pages with many
  style rules. Its Node range is the one eaa-kit already requires.
- The CI workflow `init` writes uses `actions/checkout@v7`, `actions/setup-node@v7` and
  `pnpm/action-setup@v6`, which run on Node 24.

## 0.11.1 — 2026-11-22

How eaa-kit is released, and nothing about what it does.

- **Releases are staged and approved by hand.** The release workflow authenticates to npm
  as a trusted publisher, with no stored token, and may only stage a version. It goes live
  once a maintainer approves it on npmjs.com with 2FA, so a compromised workflow can upload
  but cannot release.
- The `bin` path no longer starts with `./`. npm 11 rewrote it on publish and warned that it
  was "invalid and removed"; the command was never actually lost, and 0.11.0's `eaa-kit`
  works, but the warning is gone and `release:check` refuses the form that causes it.

## 0.11.0 — 2026-11-22

It fits your workflow, and it keeps your credentials where you gave them.

### Security

- **A crawl never follows a redirect off the site, and never sends `--header` values
  there.** Redirects were followed automatically and the destination checked afterwards,
  by which time the request had been made with every header on it. Fetch strips
  `Authorization` on a cross-origin hop and nothing else, so a preview bypass token or an
  access-proxy secret reached whatever host a page or the sitemap redirected to, and a
  localhost-only crawl could be bounced into requesting internal addresses. Each hop is
  now checked before it is requested, with at most 10 redirects.
- **In browser mode, `--header` values go to the audited site only.** They were set on the
  whole browser context, so the site's fonts, analytics and CDN scripts received them too.
  Requests to the site are now fetched without following redirects, so a page or asset
  that redirects elsewhere sends the browser on without them.
- **The page cache keys on credentials with scrypt**, not a fast hash that let anyone
  holding `.eaa-kit/cache` test password guesses against it offline.
- **Crawled markup and sitemaps are scanned in linear time.** A sitemap with an unclosed
  `<loc>` and a run of whitespace hung the crawl for good, and pages of unclosed tags took
  seconds per hundred kilobytes to check for a single-page-app shell.
- Every advisory in shipped dependencies is cleared (jsdom's `undici` and `source-map-js`).

### Added

- **`--format markdown`, and `--summary <path>`** to write it beside another format. A short
  summary for a CI job page or a pull request comment: the verdict, the rules that fail the
  run, and with a baseline what this change introduced apart from what the baseline
  accepts. Rules the engine could not evaluate are counted in it, and it stays under
  GitHub's comment limit. The GitHub Action writes it to the job summary (`job-summary`,
  on by default).
- **GitLab CI and Bitbucket Pipelines from `init`**, chosen from the git remote, or with
  `--ci github|gitlab|bitbucket`. An existing pipeline file is never overwritten: GitLab's
  job goes in a file of its own to include, in `.post` when the project's own `stages:` has
  no `test`, and Bitbucket gets a pointer to the step.
- **Sweden's new supervisor, by date.** From 1 January 2027 a Swedish statement names
  Digitaliseringsmyndigheten (förordning 2026:1769, 21 §); before that it names PTS,
  whichever version is installed. `statement --date` and `countries --date` preview either
  side (in `countries --json` too), and `countries` announces the change before it happens.
- **The HTML report prints**, on white whatever the system colour scheme, with each finding
  kept on one page, link addresses written out and collapsed detail opened. With a
  baseline it has a "Since the baseline" section: new violations, what is still accepted,
  and the entries now fixed or expired.
- `examples/summary.md`.

### Fixed

- **axe-core is pinned to 4.13.x.** The `^4.13.0` range let a fresh install pick up axe-core
  4.14, which this release was never tested with and which runs more rules, so a project's
  CI could start failing on findings no changelog announced. One already did: under 4.14,
  `label-content-name-mismatch` (WCAG 2.5.3) fails Starlight's search button. An axe-core
  upgrade now comes in a release of its own that names its new rules, and `release:check`
  refuses a range that would let one in unannounced.
- A dated flag such as `--expires-on 2027-02-30` was taken as 2 March. A date that does not
  exist is refused now.
- In browser mode, a Playwright on `NODE_PATH` or installed globally was loaded ahead of
  the project's own `@playwright/test`.
- The GitHub actions are on their Node 24 majors (`checkout@v6`, `setup-node@v6`,
  `upload-sarif@v4`, since v3 is deprecated in December 2026), in the composite action, the
  workflow `init` writes, and the docs.

### Not in this release

- The HTML report in the site's language (de, fr, nl, es, it). It moves to the next
  release rather than shipping half-translated.

## 0.10.0 — 2026-10-01

It finds your site, whatever it is built with.

### Added

- **Next.js, in depth.** With no directory, a Next.js app that renders on a server is
  built, started with `next start` on a free port, and crawled from the list of pages its
  own build manifests give, so a page nothing links to is still audited. `basePath`, the
  default locale's unprefixed paths and `trailingSlash` are respected; API routes, error
  pages and metadata files are left out. A dynamic route with no prerendered pages is named
  as not audited, with the reason. A standalone build is served by its `server.js` when its
  static files are in place. `next dev` is never used.
- **Twenty more stacks**:
  - apps: Qwik, SolidStart, TanStack Start, Analog, Vue CLI, Parcel, Rsbuild, Rspack and
    Ember;
  - documentation and static generators: Hexo, MkDocs, Sphinx, mdBook, Zola, Quarto and
    Pelican, each with its output directory read out of its config;
  - never started, and pointed at `--url`: Drupal, Statamic, and Ghost and Shopify themes.

  Hugo is also found through `config/_default/`. Zola is told from Hugo by what
  `config.toml` says, and Hexo from Jekyll by its dependency.
- **Monorepos.** Run from the root of a pnpm, yarn or npm workspace, or a Turborepo, Nx or
  Lerna repository, `eaa-kit` finds the packages that are sites. One site is audited as
  though the command ran inside it. Several are listed with the command for each. `init`
  asks which site to set up and writes the config there.
- **Package managers.** Corepack's `packageManager` field is read first, then the lockfile:
  Bun's text `bun.lock`, `deno.lock` and `package-lock.json` as well as pnpm's, yarn's and
  Bun's binary one. The lockfile is looked for up to the repository root. Deno runs scripts
  as tasks, and `init` writes a Deno or Bun setup step into the workflow.
- **`eaa-kit detect [dir]`** says what an audit here would do, and the evidence for each
  part: the framework and what identified it, the package manager and why, the build
  output or what would be built or started. It builds, starts and writes nothing.
  `--json` prints the same as data.
- **`eaa-kit doctor [dir]`** checks, on one screen, everything the tool needs in a
  project. Each problem is followed by the command that fixes it:
  - the Node.js version;
  - the package manager;
  - the site;
  - the config;
  - a GitHub, GitLab or Bitbucket pipeline;
  - the baseline and any expired entries;
  - Playwright and Chromium.

  It exits 2 only for what stops an audit from running.
- **A recorded answer for every stack.** `tests/fixtures/stacks` holds one project layout
  per kind of stack, with the answer `detect` must give for it, and the suite checks each
  one. A nightly job scaffolds Next.js, Astro, SvelteKit, Nuxt, Docusaurus and a Vite app
  from their official starters, installs them and audits them with no directory.

### Changed

- **A single-page app's empty shell is no longer audited as a clean page.** A page with
  nothing a visitor could perceive before a script runs, such as a Vite build's
  `<div id="root"></div>`, is set aside and listed in `completeness.unreachable`. A build
  that holds only a shell stops with exit 2 and the command to audit it with `--browser`,
  which runs the script as before.
- **`storybook-static/` is never audited** as part of the site.
- **Servers are started on a free port,** offered through `PORT`. The address a server
  prints is read through colour codes and `0.0.0.0`. The Angular, Gatsby, Hugo and Jekyll
  default ports are also tried.

### Fixed

- **On Windows, a server the audit started is stopped with everything it started.**
  Stopping only the `cmd.exe` that ran the script left the real server running after
  the report was written, holding its port and its directory.
- **A Deno workflow from `init` no longer stops at its first step.** It was given
  `deno install --frozen` as the install command, which is not a dependency install on
  every Deno version. Deno projects now get no install step, since `deno task` fetches what
  the build needs.
- **A Deno project with no `package.json` gets a workflow that sets up Deno and builds.**
  `deno.json` and `deno.jsonc` are read for the `build` task, and a Deno config marks the
  project as Deno even before it has a lockfile.
- **A Next.js build's own page list is crawled before the sitemap.** With a sitemap larger
  than `--max-pages`, the limit used to run out on sitemap entries, leaving pages only the
  build listed unrequested.
- **Packages a workspace excludes (`!apps/legacy`) are no longer offered as its sites.**
  pnpm's exclusions were dropped. An excluded site could turn a one-site monorepo audit
  into a prompt to choose between sites.

### Report format

- `completeness.discovery` can now be `"manifest"`: the pages came from the project's own
  build, a Next.js build's manifests. `schemaVersion` stays 2, since no field was removed
  or renamed. A consumer that switches on `discovery` should expect the new value.

## 0.9.1 — 2026-09-26

### Fixed

- **The eight newer countries' citations are checked against the official text of each law**
  (Belgium, Czechia, Denmark, Finland, Ireland, Poland, Portugal, Sweden), and the
  `unverified` marker is gone from `eaa-kit countries` and the docs.
  [docs/citations.md](docs/citations.md) records which text and version each claim was
  checked against. Three templates were wrong and are corrected:
  - **Denmark** (`da`, `en`): said financial services are supervised by Finanstilsynet.
    Under § 45, stk. 2 of lov nr. 801/2022, Sikkerhedsstyrelsen supervises consumer
    banking services as well as e-commerce. The example of split supervision is now
    electronic communications (Energistyrelsen).
  - **Czechia** (`cs`, `en`): said ČOI supervises compliance with the whole Act. § 19 of
    zákon č. 424/2023 Sb. gives some services to other bodies; the statement now says ČOI
    supervises e-commerce services and that others supervise some other services.
  - **Portugal** (`pt`, `en`): said the supervisory authorities report non-compliant
    products and services to the INR. Art. 36.º of Decreto-Lei n.º 82/2022 has the INR
    monitor the regime and forward complaints sent to it; the statement now says that.

  A statement generated with 0.9.0 for Denmark, Czechia or Portugal should be generated
  again.

### Added

- **`pnpm release:check`**, for maintainers: what has to be true before a version is
  tagged (the tag matches `package.json`, the changelog has a dated heading and no
  "Unreleased" section, the Action is pinned to this version in the docs, and the examples
  were generated by it). CI runs it on any PR that changes the version, and the release
  workflow runs it against the tag before publishing, so a tag like v0.8.0, cut on a commit
  that still said 0.7.0, is caught before it is pushed.

## 0.9.0 — 2026-09-24

The first release since 0.7.0, and it carries 0.8.0 as well: 0.8.0 was tagged but never
published, so its entry below is part of this release.

Released with the citation check still open. The eight countries added in 0.8.0 and 0.9.0
(Belgium, Czechia, Denmark, Finland, Ireland, Poland, Portugal, Sweden) ship with the
`unverified` marker that `eaa-kit countries` and `docs/statement.md` show, and their
templates cite the statute and the supervisor without article numbers or fines. Their
citations were established from secondary sources and cross-checked against search
excerpts from the official sites, which agree with every one of them. The check against
the full primary text is still to be done, and the marker comes off where it is.

### Added

- **`init` sets up the baseline and the CI workflow as well as the config.** After the
  config it offers a baseline, when a built site is already there, and points the
  config's `audit` block at it. It also offers a GitHub Actions workflow, when the project
  is in a git repository. The workflow is written for the project: package manager, build
  script, build directory, baseline, `working-directory` in a monorepo, and the action
  pinned to this release. An existing workflow is never overwritten. `--no-baseline` and
  `--no-ci` turn either offer off.
- **Errors say what to type next.** The exit-2 paths a new user is likely to meet end with
  the command that fixes them, on a line of their own:
  - a missing config points at `eaa-kit init`;
  - a language the country does not have points at `--lang` with one it does;
  - an unknown country points at `eaa-kit countries`;
  - a missing report, baseline or review record points at the command that writes one;
  - a mistyped flag points at that command's `--help`.

  Errors carry this as a `next` field, so the message still says only what went wrong.
- **Five more statement templates: Belgium in German, and Czechia, Denmark, Finland and
  Sweden.** Each new country has its own language and English; `cs`, `da`, `fi` and `sv`
  are new `--lang` values. That makes fifteen countries and thirty-one templates.
  `init` now reads `sv`, `da` and `cs` as their countries too.

  **Given up, as in 0.8.0:** these citations come from regulators' pages, government
  portals and law firms, because the official gazettes could not be reached. They are
  marked unverified and cite no article numbers and no fines. Finland has no Swedish
  rendering yet.

- **Redirects are found before the crawl, and a redirect to another site is never
  followed without agreement.** The entry URL is followed one hop at a time first. When
  it leads to another site, as `www.gtainside.de` does to `www.gtainside.com`, the new
  `--redirects` option decides what happens:
  - `ask`, the default, asks at the terminal, and stops when there is nobody to ask;
  - `follow` goes on;
  - `stop` never does.

  Stopping names the two commands that go on. A redirect within the same site (`www.`,
  http to https) is followed without a question. A followed redirect is recorded in every
  report: two console lines above the counts, a *Redirected* row in the HTML report,
  `completeness.entryRedirect` in the JSON report and an `entryRedirect` property in SARIF.
  There is a `redirects` config key and a `redirects` input on the GitHub Action.
- **A sign-in wall stops the run instead of being audited as the site.** It is caught
  from evidence the site gives: a 401 or 403, a redirect to an identity provider, a
  redirect to a sign-in path, or a redirect to a page with a password field. The run
  exits 2 with the credentials flag to use. Credentials are no longer sent past a hop
  that leaves the entry's origin. Pages that all land on one address during the crawl are
  now called a sign-in page when that page has a password field.

### Changed

- A crawl whose entry URL redirects to another site used to fail every page as
  "redirected off" and end with "Could not fetch". It now stops before crawling, says
  where the site went, and names the commands to go on. The exit code is 2 either way.
- The baseline and review-record errors no longer put their fix in the message text. It
  moved to the error's `next` field, which the CLI prints under the message.

## 0.8.0 — not published

Tagged on 2026-09-24, but the tag was on a commit where `package.json` still said 0.7.0,
the release workflow stopped at its version check, and nothing reached npm. The tag was
withdrawn and everything here shipped in 0.9.0.

### Added

- **`eaa-kit` on its own is now the whole first run.** It used to print the help and exit 2.
  With nothing set up (no config, no flags), it finds the site, audits it, prints the
  report, writes the HTML report to `.eaa-kit/report.html`, and ends with what it found
  out about the project and which command to run next. `.eaa-kit/` gets its own
  `.gitignore`. A folder with no site in it is left untouched. The exit codes are
  `audit`'s: a first look at a site with critical barriers does not exit 0.
- **A folder of hand-written HTML is found.** No `package.json` and HTML at the top level
  means the folder is the site, and `audit` with no arguments audits it where it stands.
- **`init` reads what the built site says about itself.** `<html lang>` becomes the
  default language and, where it points at one, the default country: `pl` is Poland,
  `fr-BE` is Belgium, `en` and `fr-CA` suggest nothing. The canonical link becomes the
  default address. These are only defaults: `init` still asks, because a site's language
  does not settle which country's law applies.
- **Four more countries: Belgium, Ireland, Poland and Portugal.** `BE` in French, Dutch and
  English, `IE` in English, `PL` in Polish and English, `PT` in Portuguese and English —
  fourteen templates to twenty-two, each written under its own country's law rather than
  translated from another's. Belgium and Portugal say that supervision is split instead of
  naming one body as if it owned the subject. `pl` and `pt` are new `--lang` values.

  **Given up, and said so:** the statute, the authority and the enforcement route for these
  four were established from regulators' pages, government portals and law firms. The
  official gazettes could not be reached from where the templates were written. So they
  cite less than the older seven, with no article numbers and no fine amounts. They are
  marked in `eaa-kit countries` and in the docs until somebody has checked them against
  the primary text, and that check blocks the 0.8.0 tag. Belgium has no German rendering;
  that is 0.9.
- **`eaa-kit countries`** lists every country a statement can be written for, with its
  languages, statute and the authority its template names. `--json` prints the same list
  for other tools.
- **`audit --watch`** audits again whenever the build directory changes. Unchanged pages
  are reused from the cache, so a save costs about as much as the pages it touched.
  `--watch` with `--url` is an error rather than a poll dressed up as a watch. A watch
  exits 0 when stopped, whatever it last found. A change that lands mid-run starts another
  run rather than being dropped.

### Changed

- **`init` no longer turns an unrecognised country into Austria without a word.** It asks
  again, with the list, and accepts a country's English name as well as its code. After
  three unrecognised answers it still writes the file, since a typo should not cost every
  other answer, but it says the country is a default and not what was typed.
- What the tool knows about each country lives in one registry, `src/config/countries.ts`.
  A test fails when a template exists without its registry entry, or an entry without its
  template.

## 0.7.0 — 2026-09-10

### Added

- **A run now reuses what it already measured, and a run with nothing to re-audit never
  loads an engine.** `.eaa-kit/cache/` holds one result per page, keyed by the page's path
  and a hash of its markup; a page that has not changed byte for byte is not audited again.
  `--no-cache`, or `cache: false` in `eaa.config`, turns it off.

  The saving is not marginal. A page costs about 80 ms at the margin, but everything
  *before* the first page costs about 900 ms, nearly all of it loading jsdom. Pages are
  collected and hashed before anything decides an engine is needed, so a run whose pages
  are all reused skips that entirely: twenty pages go from ~2,520 ms to ~230 ms, against
  ~165 ms for `eaa-kit --version`, and a test asserts the engine is handed no pages rather
  than merely finding none. On a real site the other half matters more — a commit that
  touches three templates stops paying to re-audit two hundred pages. Every number here is
  from `pnpm bench`, below, and can be re-run.

  What makes this worth having rather than merely fast is that a reused result is never
  presented as a fresh one. Reuse is its own count in the completeness record, never added
  to `audited`: all four formats say how many pages were reused and from when, the JSON
  report carries `completeness.reused` and a `reusedFrom` date on each page, and SARIF
  carries `pagesReused`. `eaa-kit diff` reads that marker and refuses to call a violation
  fixed on a page the later run did not look at — until now its only test for "this run
  examined the page" was that the page had no error, which a reused page also does not
  have, so a cached run could have reported work nobody did. A test asserts that a run
  reusing everything reports exactly what the same run reports under `--no-cache`; if that
  ever stops being true, the cache is not a cache but a second opinion.

  Every input that could change a verdict is part of the key — eaa-kit's version,
  axe-core's version, the rule tags, the engine, `--fast`, the viewport, `--base-url`, the
  timeout, and any `--header` — and a mismatch in any of them discards the whole cache
  rather than reasoning about which entries might have survived. Credentials are in the key
  as a hash and never as text, which is the line this project already holds for
  `eaa.config`. Four things are deliberately never stored: absolute paths and URLs, because
  they describe a machine rather than a page; how long the audit took, because it is not
  reproducible; whether a baseline accepted a violation, because that is re-decided every
  run; and the result of a page that could not be audited, because a timeout is one bad
  afternoon and caching it would make it permanent. An unreadable entry is a miss, never a
  stale verdict, and a cache that cannot be written at all leaves the run correct and
  merely as slow as it would have been.

  Reachable from where runs actually happen, which is the rule every flag here follows:
  every build plugin takes `cache`, and the GitHub Action takes `cache` too — where it is
  worth nothing until the workflow restores `.eaa-kit/cache` between runs, which
  [docs/integrations.md](docs/integrations.md) now shows how to do. `eaa-kit baseline` is
  deliberately left out: a baseline is a file somebody commits and lives with for months,
  and it is worth a second to build one from a run that looked at every page itself.

  `completeness.reused` and `reusedFrom` are new fields, so the JSON report's
  `schemaVersion` stays at 2. A report written before they existed is read as it was meant:
  those runs audited every page they listed.

- **The statement says what a person checked.** 0.6.0 gave the manual review somewhere to
  live and then stopped one step short: `statement --review` read the record only to refuse
  a claim the record contradicted. The loop closes here. The "preparation" section of the
  document now carries one more fact, in the language the statement is written in:

  > 4 of the 55 success criteria in WCAG 2.2 at Levels A and AA were checked manually.
  > The most recent of those manual checks was recorded on 4 April 2026.

  It belongs there because the sentences beside it describe an automated run that cannot
  reach 34 of those 55 criteria. A reader who cannot tell a criterion nobody checked from
  one no machine could check is being told less than the truth, and closing that gap is the
  whole reason the review record exists.

  **What it never says is what the review concluded.** A recorded result is a claim by a
  person, and the place for a claim in this document is the barrier list, which a person
  writes in their own words; turning a `not-met` entry into a conformance sentence would be
  this tool putting a legal position in somebody's mouth. A record of `met` entries and a
  record of `not-met` entries produce the same document, and a test asserts exactly that.
  Two more refusals for the same reason: a record nobody has answered yet produces no
  sentence at all, because generating a worksheet is not doing the review, and a record with
  no dates gives the count without a date, because an undated entry cannot be shown to have
  happened at any particular time.

  Written into all fourteen templates, each mirroring the automated-run sentence already in
  it, so the grammar and the register come from text written for that country rather than
  from a translation of the English. `examples/statement.audit.de.md` is regenerated with
  both kinds of evidence behind it.

- **Node 26 in the CI matrix**, which `engines` has claimed since 0.6.0.

- **`pnpm bench`**, so the numbers this project quotes can be re-run by anybody. Until now
  every performance claim here was a number in a doc comment produced once by a benchmark
  that no longer existed — the worker pool's thresholds are still calibrated to "a 4-core
  box" that lives only in a commit message, and a regression in any recorded win would have
  been invisible.

  `scripts/bench.mjs` measures the fixed cost of a run, the marginal cost of a page, a
  cached run against a cold one, and the four report renderers, over a twenty-page site it
  generates itself — its own template rather than a test fixture, so the numbers move when
  the tool changes and not when a fixture does. Medians of five runs through the built CLI
  as a separate process, because that is what a user waits for.

  Deliberately not a CI gate: timing on a shared runner is noise, and a gate that goes red
  on somebody else's neighbour teaches people to ignore it. It prints a table two checkouts
  can be compared on and stops there.

### Fixed

- **"axe-core has rules touching 23 of the 55 criteria" was two too high**, in the README,
  two docs pages and a module comment. Two of those 23 — 1.3.4 Orientation and 2.5.3 Label
  in Name — are covered only by rules axe-core tags experimental, which this tool does not
  run, so a run cannot reach a verdict on them and never claimed to. The number that
  matches what the tool does is **21**, and it now says 21. Nothing computed moved: the
  reports have always counted those two among the criteria a person must check, which is
  where the contradiction was visible — 55 minus 23 is not 34.

  Caught by a new test that pins both counts, added this release exactly because they are
  computed from axe-core's rule set and an upgrade can move them. It found the drift it was
  written for on the day it was written.

## 0.6.0 — 2026-09-09

### Added

- **`eaa-kit checklist`, and `audit --review`**: the manual review, written down where a
  run can read it back. Of the 55 WCAG 2.2 A and AA success criteria, 34 have no automated
  rule at all. Every report has said so since 0.3 and that is where it stopped — there was
  nowhere to put the answer, so a site nobody had reviewed and a site audited by hand last
  week produced identical coverage.

  `checklist` writes two files from one list of criteria: `eaa-review.json`, the record the
  tool reads back, and a Markdown worksheet with what each criterion requires and the check
  to do by hand. Re-running keeps every answer already recorded and fills in only what is
  missing, so a review done over three sittings survives; a record that exists and cannot be
  parsed stops the command rather than being replaced, because it holds work no tool can
  redo.

  What a review is not allowed to do is the half that decides whether this was worth
  shipping, and all four refusals are asserted. It never overrules the engine: a criterion
  the run decided keeps its verdict, and an entry recorded against one is shown as not
  counted, with the reason. It never moves the four coverage counts, which still partition
  the standard by what the engine reached — what a person recorded is counted separately and
  never added to them or divided into anything. It never counts `unreviewed`, because
  generating the worksheet is not doing the review. And under `--review-max-age <days>` it
  never counts an entry that has aged out, nor an undated one, since an undated review
  cannot be shown to still hold.

  A recorded result is a claim by a person, with the same standing as the claims in the
  statement this tool writes: reported, never verified, and labelled as such wherever it
  appears. `--review` and `--review-max-age` can be written down once in `eaa.config` as
  `review` and `reviewMaxAge`. Two things it deliberately does not do yet: the statement
  does not read the record, and staleness is by the calendar rather than by the pages the
  review covers. Both are in [docs/review.md](docs/review.md).

  The JSON report's `coverage` gains `reviewed`, `reviewedNotMet` and `reviewNotCounted`,
  and each criterion an optional `review`. New fields, so `schemaVersion` does not move —
  nothing existing changed meaning, and a run with no review produces the report it always
  did, byte for byte apart from those three zeroes.

  Reachable from where runs actually happen, which is the rule `--fast` set in 0.5.0: the
  GitHub Action takes `review` and `review-max-age`, and every build plugin takes `review`
  and `reviewMaxAge`. Neither ever changes whether a build fails. SARIF carries the three
  counts in `run.properties`, beside the unevaluated counts already there, and never as an
  alert: an unreviewed criterion is not a defect at a source location, and filing one would
  bury the failures that are.

- **`eaa-kit baseline --prune`**, which removes the entries a run shows are gone and adds
  nothing. The audit has always said when entries no longer match — that is the good news,
  somebody fixed them — but acting on it meant editing JSON by hand, so mostly nobody did
  and baselines accumulated barriers fixed years ago while looking exactly like one nobody
  had read. Adding nothing is the difference between this and recording the baseline again,
  which accepts whatever the site fails today. Entries for pages the run did not audit are
  kept, because from here a page nobody audited and a page that no longer exists are
  indistinguishable, and expired entries are kept and reported rather than swept up: an
  expiry date is a decision somebody made, not a barrier that went away.

- **`--header` and `--basic-auth`, for a site behind a login or a preview protection.** The
  two places small teams stage work were the two this tool could not reach: a preview
  deployment, which every host protects by default, and a CMS staging site behind basic auth
  or a session cookie. `--url` sent one fixed pair of headers with no way to add to it, so
  auditing either meant putting the site on the public internet first.

  `--header "Name: value"` is repeatable and `--basic-auth user:password` is sugar for the
  header you would otherwise base64 by hand. They are sent on every request the crawl makes —
  pages, `robots.txt` and the sitemap, because a site that needs credentials needs them for
  all three — and under `--browser` they are set on the browser context, so a protected page
  is not audited without its stylesheet. Also on `baseline`, which runs the same audit, and on
  the GitHub Action as the `headers` and `basic-auth` inputs, which read from `secrets`.

  These are credentials, and the tool writes none of them down: nothing reaches a report, a
  baseline, a SARIF log or the completeness record, and a malformed `--header` is reported by
  name rather than by echoing the value, since that case is a bad flag printing a token into
  a CI log. There is deliberately no `headers` key in `eaa.config` — that file is committed,
  and a token in it is a token in the repository — and the invocation drops the key even if
  one appears, rather than resting on the schema to do it.

- **A sign-in page in front of the site is caught rather than audited.** Found by running
  the credentials work above against reproductions of the four walls people actually meet:
  htpasswd staging, Vercel preview protection, Cloudflare Access, and a form login. The
  first three fail loudly — 401, or a redirect off the origin — and always did. The fourth
  did not: a site that redirects unauthenticated requests to a login form answers 200 to
  everything, so the crawl audited the login page, found a violation on its unlabelled
  password field, and reported `complete: true` over a site it had never seen.

  The crawl now records where a request actually answered. When several requested URLs
  answer at one address, or a whole crawl comes back as the single page it was redirected
  to, those URLs are recorded as pages the run never reached — which puts them in every
  report's "what this run did not measure", takes `complete` to false, and prints the
  credential flags to try. Ordinary redirects are untouched: a locale prefix, a trailing
  slash, anything landing somewhere of its own, all still report a complete run.

- **The statement refuses to contradict the evidence beside it.** The README has said since
  0.1 that a statement claiming full conformance for a site that is not conformant is worse
  than no statement at all, and the tool did nothing about it: the claim came out of the
  config file, the report came in through `--audit`, and nothing ever put the two in the same
  room. A run could print a document claiming full conformance directly above the list of
  barriers that disproves it.

  Two claims are now refused, with exit 2 and no file written: `compliant` while the audit
  report lists barriers, and `compliant` while a review record passed to the new `--review`
  has criteria recorded as `not-met`. Refused rather than warned about, because this is the
  one output of this tool published under somebody's name — the failure mode is a false
  statement on a website rather than a wrong number in a terminal — and the message names the
  fix, since `partially-compliant` is the ordinary answer and does not read that way to
  somebody filling in a config for the first time.

  Four things warn instead, with the document still written: an `assessedOn` in the future or
  more than a year old, an audit that ran after the date the statement gives as its
  assessment, and a report more than a year old. An old date is not a false claim; it is a
  document nobody has revisited, and only the publisher knows whether the site has moved.

  Nothing is checked without evidence — `eaa-kit statement` on its own behaves exactly as it
  did. `--review` is read for this check alone and reaches none of the text. The check is
  exported as `checkStatementEvidence` for anything driving the renderer directly.

### Changed

- **The reports derive the run's numbers once.** The console report counted violations,
  elements, pages and accepted elements with its own reduces while the HTML report computed
  the same summary twice and the JSON report built it properly; all three now read the one
  the JSON report builds. The rule catalogue JSON and SARIF each walked separately is one
  function, as are the engine label all four repeated and the comparator two of them wrote
  out. No output moved — `examples/` regenerates byte-identical — and three reports of one
  run can no longer disagree about how many violations there were.

  First pass of `ponytail`, a compaction skill checked in at
  `.claude/skills/ponytail/SKILL.md`, which is now how this project keeps its own code in
  shape: existing modules in scheduled passes, and new code before its pull request.
  [ROADMAP.md](ROADMAP.md) says which modules are next.

- **`examples/` is regenerated and diffed in CI.** Those files are generated output, checked
  in so the formats can be read as whole documents, and nothing was making sure they still
  matched the code. Regenerating them is now a test: a change to what the tool prints has to
  show up in the diff and be explained, and a refactor claiming to change nothing has to
  prove it. Three things that moved on their own are frozen by the generator, which is what
  made the check possible at all: the day a baseline records, the report timestamp the
  German statement quotes back as prose, and the checkout's own absolute path, which a JSON
  report records as the `file://` URL each page was audited at. The first run of the check
  in CI caught that last one, which is the argument for having it.

### Fixed

- **Plurals in two counts this release added**: "2 entrys" and "4 criterions". `plural` now
  carries the short list of irregular nouns this package's own output uses, which also
  retires the hand-written ternary `baseline` had been carrying around the same problem.

- **An unclassified impact is called "unclassified" in the per-page console listing**, as it
  already was in the issues section, the HTML report and the JSON summary. One run, one
  finding, one word. Visible only under `--per-page`.

## 0.5.0 — 2026-09-01

### Added

- **Statements for Spain, France, Italy and the Netherlands**, in each country's own
  language as well as English. Three countries was the DACH region; the tool is named after
  a directive that applies across the EU, and these four are the largest markets it applies
  in.

  Each is a document under its own law rather than a translation of the Austrian one, which
  is the rule Switzerland already set here. `ES` names Ley 11/2023; `FR` the ordonnance
  n° 2023-859 and article 47 of loi n° 2005-102; `IT` the d.lgs. 82/2022 that amended the
  legge Stanca; `NL` the Implementatiewet toegankelijkheidsvoorschriften producten en
  diensten. Where a national regime prescribes a declaration with a form of its own — the
  RGAA declaration and multi-year plan in France, the dichiarazione filed on AgID's model in
  Italy, RD 1112/2018 for the Spanish public sector — the template says so, rather than
  letting a generated file look as though it discharges the obligation. Where supervision is
  genuinely split, between the Spanish state and the autonomous communities or across six
  Dutch authorities, it says that too rather than naming one body and sounding certain.

  The language matrix is sparse on purpose: a country has the language its law is
  administered in, and English. `--country AT --lang fr` is an error naming the languages
  Austria does have, not a fall back to another language — a legal document published
  quietly in a language its readers may not have is worse than a run that stops.

- **Audit defaults in `eaa.config`.** The config file has served the statement alone since
  0.2, so a project that audits with the same six flags on every run had nowhere to write
  them down but the build script that repeats them. An `audit` block is that list, said
  once, and `baseline` reads the keys that mean the same thing to it.

  Everything in it is a default and every typed flag beats it: the file is what a project
  usually wants, and a flag is what somebody wants on this run. A block nobody could
  override would make a one-off `--browser` check impossible without editing a committed
  file. The block is read by a schema of its own, so a project wanting audit defaults does
  not have to write a whole statement config to get them; `--config <path>` names a file
  instead of searching for one. No config file at all still runs exactly as before.

- **`--fast`**, which skips the rules the browserless engine cannot decide rather than
  running them and discarding the answer. Colour contrast is computed against a stylesheet
  jsdom never fetched and target size against boxes that are all 0x0; both verdicts are
  thrown away as untrustworthy, and the work to produce them is not cheap — colour contrast
  is the most expensive rule axe-core has. Skipping the set is 14-19% of a page and 8-10%
  of a whole run once start-up is counted.

  The verdict does not move. Every skipped rule is still reported as not evaluated with the
  same reason, no skipped rule ever becomes a pass, and the coverage view is
  criterion-for-criterion identical — all three asserted. What is given up is the element
  list: a rule that ran can name the elements it could not decide, which are the ones a
  person then checks by hand, and a rule that never ran cannot. That is the whole of the
  trade, which is why it is a flag and not the default. No effect under `--browser`, which
  can decide those rules for real, and it says so rather than ignoring the flag quietly.

  Available to the build plugins as `fast` and to the GitHub Action as the `fast` input,
  which is where most runs of this tool happen: a flag the changelog sells and CI cannot
  reach is not a feature anyone has.

### Changed

- **The baseline file's `schemaVersion` moves to 2** and the JSON report's to 2, because
  `fingerprint` changed meaning in both. Neither is read across the boundary: a baseline
  written by 0.4.0 records identities under the old rule, and matching them against the new
  one would suppress nothing while looking as though it had, so it is refused with the
  command that rewrites it. `diff` likewise refuses to compare a 0.4.0 report against a
  newer one — that comparison is precisely the one that reports every document-level
  barrier as both new and fixed. SARIF's partial fingerprint key moves to `eaaKit/v2` for
  the same reason, which is what tells code scanning these are a new scheme rather than
  defects that moved.

  Re-record a baseline with `eaa-kit baseline`, and read the new file before committing it:
  it lists what this run found, which is not necessarily what the old one accepted.

- **`--browser` audits four pages at once instead of one.** This runner took pages strictly
  one at a time while the browserless one had a whole measured worker pool, which had it
  backwards: the browser is the slow engine, and it spends most of a page waiting on the
  stylesheets and images it fetches rather than on the CPU. Over 24 pages of a styled site,
  17.9 s became 7.7 s. `--concurrency` now sets this too — threads without `--browser`,
  open tabs with it — and its help text says so. Four is the default because each open page
  holds a document tree, its decoded images and its own copy of axe-core, so Chromium's
  memory is the limit rather than cores. Results are placed by position rather than pushed
  as they arrive, and a test asserts that runs at 1, 4 and 8 tabs produce the same report
  page for page.

- **A run with nothing to fix no longer reads the project's source.** The component index
  exists to answer one question — which file a failing element was written in — and a clean
  run never asks it, but it was built anyway before either report rendered. Measured on a
  1500-file project auditing one clean page: ~450 ms and ~20 MB spent on lookups that never
  happened, scaling with the source tree rather than with anything the run did. It is now
  built only when there is an element to attribute.

- The per-page timeout constant moved to `result.ts` so the worker pool can read it without
  pulling 630 ms of jsdom into a module that deliberately avoids it — the same move
  `ENGINE_BLIND_RULES` already made.

- **Compiled bytecode is reused between runs.** Importing jsdom is ~700 ms and axe-core
  another ~130 ms to import and compile, and V8 paid to compile both from source on every
  invocation of a CLI that build scripts run over and over against unchanged code. Node's
  compile cache is enabled in the CLI entry and again in the audit worker, since the cache
  is per-thread and each worker compiles its own copy. A one-page audit goes 1397 ms to
  1256 ms; a fifty-page one is unchanged, which is the expected shape for a fixed cost.
  Best-effort: a read-only or sandboxed cache directory makes a run slightly slower and
  nothing else.

- **`--fail-on` and `--format` no longer carry a commander default.** Commander writes a
  default into the parsed options whether or not the flag was typed, which would have
  silently overruled the config file on the two flags most worth putting in it. Both still
  default in the command itself, to the same values the help text names, so nothing about a
  run changes.

### Fixed

- **`audit --browser` audited nothing at all unless it was given a directory.** The
  runner takes the build directory so it can serve the pages over loopback; passing
  nothing is how a caller says these pages came off a running site and already have
  somewhere to be fetched from. The audit command passed the directory *the user typed* —
  which under auto-detection is nothing, because auto-detection is the thing that works it
  out. So `eaa-kit audit --browser`, the form the README leads with, skipped the server and
  navigated Chromium to `/home/you/site/dist/index.html`: a filesystem path, not a URL.
  Every page came back `Cannot navigate to invalid URL`.

  The collection stage now reports the directory it settled on, and both commands pass that
  along. A real crawl still passes nothing, because serving a crawled page back out of a
  copy on disk would audit the markup with the server that produced it cut out of the
  picture. `--browser` with an explicit directory was never affected, which is why the
  suite did not see it: every browser test named one.

- **A run where every page failed reported "No violations".** The count in that sentence was
  of pages attempted, not pages audited, so a run that could read none of them opened its
  summary with a clean result in green — the exact fail-open the rest of the tool is built
  to refuse — with the error line beneath it. It now says nothing was audited, and where
  only some pages failed the counts are over the pages that were actually read, so
  "no violations across 2 pages" cannot describe a run that opened one.

- **A baseline stopped suppressing a barrier when anything else on the page changed**, and
  `diff` reported that same untouched barrier as **fixed**. The identity of a violating
  element hashed the element's whole outer markup, and for the document-level rules —
  `html-has-lang`, `document-title`, and every other rule that fails against `<html>` — the
  element's outer markup is the entire page. Adding one paragraph gave them a new identity,
  and all three consumers of that identity believed it: the build went red on barriers a
  team had accepted, `diff` announced a missing `<title>` as fixed while the page still had
  none, and SARIF churned its fingerprints so code scanning closed an alert and opened an
  identical one on every edit.

  The hash now covers the element's opening tag and not its descendants. Where two elements
  share an opening tag, axe-core's selector already tells them apart — it qualifies an
  ambiguous match with `:nth-child(…)` — so nothing that could be distinguished before
  stops being distinguishable, and a barrier that is genuinely fixed still changes identity.
  This moves both file contracts; see **Changed**.

- **A browser run reported criteria as unevaluable and advised `--browser`.** The coverage
  view consulted the table of rules jsdom is structurally blind to without asking which
  engine had run, so a report produced in real Chromium said colour contrast and target
  size were beyond it, and closed by suggesting the flag that run had been given. It now
  believes a browser run's own results: a rule reaches no verdict there only if that run
  said so.

- **A filter that excluded every page was reported as an empty build directory**, together
  with framework advice naming another directory to audit — a fix for a path that was never
  wrong. `--include`/`--exclude` matching nothing now says so, and echoes the patterns it
  was given.

- One unreachable page was counted in the singular and conjugated in the plural: "1 page
  could not be reached, and were not audited".

- **The per-page timeout could not stop the thing it was written for.** It is a
  `Promise.race`, and a race cannot interrupt synchronous work: neither jsdom's parse nor
  axe-core's walk of the tree yields, so the timer meant to stop them never gets to run.
  Measured on a 120,000-element document with a two-second ceiling, the audit was still
  going more than ten minutes later — and because the pool waits on its workers, the whole
  run went with it. A CI job hung until the platform killed it, which is the failure the
  ceiling exists to prevent.

  The pool supervisor now keeps its own deadline per page and terminates the thread that
  overruns it, which is the only thing that stops synchronous work. The page is recorded as
  unaudited rather than left looking clean, and the surviving workers carry the rest of the
  run. Two configurations still have no hard ceiling because both refuse the threads that
  would carry one — `--concurrency 1`, and a machine with too few cores to spare one — and
  that is now documented rather than implied.

- **Nothing capped the size of an input.** `readFile` and `response.text()` both buffer
  whatever they are given, so a generated catalogue, a database export carrying an `.html`
  extension, or a server that does not stop sending was an out-of-memory crash rather than
  a report — taking every finding on every page that was fine with it. Both paths now cap
  at 32 MB, and an over-size page is reported as unmeasured through the channel that
  already exists for pages a run could not read.

- **`robots.txt` and `sitemap.xml` were fetched with no timeout**, while every other
  request had one. They are fetched before any page is, so a server that accepts the
  connection and never answers left the crawl waiting before it had reported a single page.
  They now share the request timeout, refuse a redirect that leaves the origin as
  `fetchPage` already does, and are capped like any other body.

## 0.4.0 — 2026-09-01

### Added

- **What a run did not measure is now in the report.** A crawl that fetched twelve pages of
  a two-hundred-page site, or that failed forty URLs on the way, produced a report
  byte-identical to a complete one: the crawler had already counted the failures, the
  truncation and how the pages were found, and every one of those numbers was written to
  stderr and then dropped. The person who reads the report is usually not the person who
  watched it run, so the facts now reach all four formats — a `completeness` object in
  JSON, a section in the HTML report naming each page it could not reach and why, lines in
  the console summary, and `run.properties` in SARIF.

  The HTML report grows a fourth verdict for it. A clean result over part of a site is not
  the clean result it looks like, so it no longer gets the plain pass banner: it says that
  no violations were found *and* that the whole site was not measured, because the banner
  is the part that gets quoted. Exit codes are deliberately unchanged — an incomplete run
  is not a violation, and failing builds on it would break every pipeline already running
  this tool.

- **Three more build-time integrations**: `eaa-kit/eleventy`, `eaa-kit/webpack` and
  `eaa-kit/nuxt`. Each is a thin adapter over the decision function the Astro integration
  and the Vite plugin already share, and each describes its host structurally, so none of
  them adds a dependency and installing eaa-kit in a project with no webpack still
  typechecks. Every one of the five is now driven by a real build of its host in the test
  suite, which is what caught the Nuxt module below.

  Two earn their place by knowing something the Vite plugin cannot. The **Nuxt** module
  audits in `close` rather than when Vite finishes, because Nitro prerenders afterwards — a
  Vite hook would read the build before the pages it exists to audit had been written — and
  it refuses to pass a `nuxt build` that prerendered nothing rather than reporting success
  over an empty directory. The **webpack** plugin skips watch rebuilds, since auditing a
  whole site on every keystroke would make a dev server unusable, and skips a build that
  already failed, since reporting its missing pages as accessibility findings would send
  somebody after defects nothing measured.

  Two builders deliberately get a documented command rather than a plugin, and the docs say
  why. Next has no hook that fires after `output: 'export'` writes `out/`, so a config
  wrapper would audit stale output or none. Docusaurus has the cleanest hook of any builder
  here — `postBuild` hands over `outDir` — but loads its plugins through jiti, which
  intercepts dynamic `import()`; axe-core is then evaluated without the globals it expects
  and the audit dies at the end of an otherwise successful build. A plugin was written,
  driven against a real Docusaurus build, and withdrawn on the strength of it.
  `next build && eaa-kit audit` and `docusaurus build && eaa-kit audit` are the honest
  answers — both projects are recognised, so neither has to be told where its output went.
  Their pages are still mapped back to source too; it is only the build-time hook that is
  missing.

- **What to do about a finding, not just what is wrong with it.** axe-core says "images must
  have alternative text" and links to a page about the rule; neither is the fix, and the gap
  between a report and a corrected line of code is where an accessibility tool either earns
  its place in a build or becomes something people mute. Each finding now carries who the
  barrier stops, what to change, and the corrected form of the markup that actually failed —
  the user's own element, because a textbook snippet is a second thing to translate.

  Where the fix genuinely differs by framework it is given in that idiom: where `lang` lives
  in a Next.js, Nuxt, Astro, SvelteKit or Remix project is not the same question as which
  attribute is missing. Where it does not differ — which is most rules — the same advice is
  given whatever built the site, because emitting fourteen near-identical snippets would be
  churn pretending to be coverage. An overlay states only what changes and inherits the
  rest, so a framework-specific fix cannot silently lose the corrected snippet along with it.

  Deterministic and offline: no model, no API key, no network. This sits beside a document
  with legal weight, and a plausible fix that is wrong is a worse failure than no fix at
  all — somebody would paste it, the report would go green, and the barrier would still be
  there.

- **Findings name the line as well as the file.** `componentFor` already had to find the
  literal in the source to know which file contained it; recording where it found it costs
  one more scan of one string, and `src/components/Header.astro:12` opens an editor where
  `src/components/Header.astro` starts a search.

- **How much of WCAG a run actually reaches, with the standard as the denominator.** The
  tool refuses to divide passes by failures and is right to — only `passes` is evidence,
  and the two summed would make an empty page look compliant — but refusing that number
  left nothing in its place, so "automated testing finds a minority of barriers" stayed a
  sentence in the footer rather than a figure.

  WCAG 2.2 has 55 success criteria at Levels A and AA. axe-core has rules touching 23 of
  them. Every run now says so in a line, `--coverage` lists all 55 and what the run reached
  on each, and the HTML report always includes the table. Each criterion lands in exactly
  one of four outcomes — evaluated here, not evaluable by this engine, rules ran and found
  nothing to check, or no automated rule exists at all — which are never summed or divided
  into a score. The last is the majority, and it is the point: a percentage would present a
  limit of automated testing as though it were a measurement of the site.

  Falling out of the same table: the cost of the browserless engine, said as a number
  rather than as general advice. `MANUAL_CHECKS` already recorded per rule whether a real
  browser resolves it, and nothing read that field; the report now names how many more
  criteria `--browser` would answer.

- **Six more routers can name the source file behind a page.** Remix and React Router
  (including flat routes, where `blog.post.tsx` serves `/blog/post`), Gatsby, Docusaurus,
  VitePress, Starlight and Hugo join Next.js, Nuxt, Astro and SvelteKit. The registry
  already recognised fourteen builders; the report could name a source file for five of
  them, so everyone else got `leistungen.html` — which the route mapper's own comment calls
  "accurate and unhelpful".

  Angular, Eleventy and Jekyll are deliberately still unmapped, and the docs now say why:
  Angular's routes live in a TypeScript object rather than the filesystem, and Eleventy and
  Jekyll let a page set its own URL in front matter, so their file layout is not the route.
  Mapping the default convention alone would be right until somebody used the feature.

- **WordPress, TYPO3, Craft, Laravel, Symfony, Rails and Django are recognised.** They
  write no browsable HTML to disk, so an empty `./dist` is not a path to correct — there
  was never going to be anything in it. Rather than the generic "point me at your build
  directory", the tool now names the project, the command that gets it serving, and the
  `--url` line to run next. They are identified by a file rather than a dependency, because
  a `package.json` in one of these belongs to a theme's asset build and says nothing about
  the CMS around it — which is also why a WordPress theme bundled with Vite is reported as
  WordPress rather than as Vite.

  Detected and then left alone: `eaa-kit audit` with no arguments will run a static
  builder's own build and start its preview server, and for these it does neither. Starting
  one means spawning a stateful, usually container-backed stack that may touch a database,
  which is more than an accessibility audit was asked to do.

- **`eaa-kit diff <before.json> <after.json>`**, for the question a review actually asks and
  which neither report answers on its own: running the auditor on a branch prints everything
  wrong with the site, and the two or three findings somebody introduced are somewhere in
  the middle of it. Every violating element is sorted into new, fixed, unchanged, or *not
  compared*.

  That last bucket is the reason to trust the other three. A violation missing from the
  second run has two explanations — somebody fixed it, or nothing looked at that page — and
  reporting the second as fixed would turn a crawl that stopped early into a changelog of
  work nobody did. So a violation is called fixed only where the later run actually reached a
  verdict on its page. `--fail-on` judges new violations only; failing on what was already
  there would be an audit with extra steps.

  It is not a baseline and does not replace one. A baseline is a file somebody commits and
  maintains, answering *what have we agreed to live with*; a diff is stateless and answers
  *what did this change do*.

- **Every node in the JSON report carries its `fingerprint`** — the same identity the
  baseline records and SARIF sends, so a consumer comparing two reports need not reimplement
  the hash and risk disagreeing with the two tools that already depend on it agreeing.

- **`--sitemap`**, for the site's page list when it is not at `/sitemap.xml`. WordPress with
  Yoast serves `/sitemap_index.xml`; TYPO3 and Craft put it behind a route of their own, and
  link following alone then finds only what the navigation links to. A named sitemap is used
  instead of the default rather than as well as it, so a wrong path is a visible mistake
  rather than a silent fall back to a crawl that covers less.

### Fixed

- **The integrations could not be loaded from a CommonJS config**, which is the shape most
  of their hosts use. `webpack.config.js` and `.eleventy.js` are ordinarily CommonJS, and
  every subpath export named only an `import` condition — so the
  `require('eaa-kit/webpack')` line printed in the docs failed outright with
  `ERR_PACKAGE_PATH_NOT_EXPORTED`. A documented integration that cannot be loaded as
  documented.

  Each subpath now names a `require` condition alongside `import`, pointing at the same
  file: Node's `require(esm)` loads it on every version this package supports, so nothing
  is compiled twice and the package stays ESM-only. The one thing that would break it again
  is a top-level `await` anywhere in a module graph an integration pulls in, so the packaged
  harness now loads all five entries with `require` as well as `import` — a future one fails
  there instead of in somebody's build.

- **The Nuxt module read a value that is undefined in every build.** It took the output
  directory from `nuxt.options.nitro.output.publicDir`, which Nuxt never populates — Nitro
  resolves it onto its own instance instead. The module would have refused every build,
  including a successful `nuxt generate`, with "there was nothing to audit". Its unit test
  agreed with the bug, because a hand-written stand-in only ever confirms what its author
  assumed. It is now driven by a real `nuxt generate` and a real `nuxt build`, as the Astro
  integration already was, and reads the directory from `nitro:init` where it actually
  lives. The timing claim the module rests on survived that check: at `build:done` the
  public directory does not exist, and by `close` it holds every prerendered page.

- **The Eleventy plugin audited on every watch rebuild.** `eleventy.after` fires on each
  save under `--watch` and `--serve`, so a dev server would have run a full site audit
  between keystrokes — the webpack plugin already guarded against exactly this and Eleventy
  did not. It now audits one-shot builds only, and skips the non-filesystem output modes
  (`--to=json` and friends), which write nothing to look at. A real `eleventy` build drives
  it in the tests; unlike the Nuxt module, its reading of the hook was correct to begin with.

- **A criterion with one unevaluable rule among several read as "nothing to check".** WCAG
  2.1.1 Keyboard is the only criterion whose rules are mixed: `scrollable-region-focusable`
  needs computed overflow, while `frame-focusable-content` and `server-side-image-map` are
  DOM-determinable. Requiring every rule to be blind before reporting a criterion as
  unevaluated meant a page with no frames and no image maps reported 2.1.1 as though the
  rules had run cleanly — while the same report's rule listing said
  `scrollable-region-focusable` had reached no verdict. One document contradicting itself
  about a Level A criterion, in the direction that understates the gap: the browserless
  engine's cost was reported one criterion lower than it is. A test now asserts the two
  views cannot disagree.

- **The bundled GitHub Action example pinned a version three releases old**, and the runnable
  copy of the workflow told readers to use a moving `@v0` tag that `docs/integrations.md`
  says on the same page does not and will not exist. The example and the documentation now
  agree.

- **A Gatsby project is no longer reported as Next.js.** Route conventions were matched by
  probing directories in declaration order, and `src/pages` belongs to Next.js, Astro,
  Gatsby and Vue alike, so whichever was declared first claimed it. The mapping was right
  and the name beside it was wrong. Which convention applies is now decided by what the
  registry says the project is, falling back to probing only where it recognises nothing.

- **One unreadable file no longer fails the whole collection.** A single bad permission bit
  in a build directory rejected every page with it, so the run reported as a crash rather
  than as the one page nobody could look at. The rest of the build is audited and the file
  is named in the report. The failure is only swallowed where a caller has undertaken to
  report it, so nothing goes missing silently.

### Changed

- The engine-blindness table moved from the jsdom runner to `result.ts`, beside the
  `BlindRule` type it instantiates. It is data about what an engine can see, not about the
  jsdom library, and a module reachable from the CLI's startup path could not read it where
  it was without pulling 630 ms of jsdom into `eaa-kit --help`. Both names are still
  exported from the runner, so nothing that imported them had to change.

- **Duplicated code folded into shared helpers**, with no change to any report, exit code
  or public export. Six modules had their own `try`/`stat`/`catch` for whether a path
  exists; the URL a page is audited under was written out three times, once with a comment
  asking that it be kept in step with the others; four sorters separately agreed by hand
  that an unclassified impact ranks with the most severe; the console and HTML reports each
  grouped the unevaluated rules and built the coverage line themselves; and `audit` and
  `baseline` each spelled out the same engine selection and the same setup-failure
  handling. The HTML report now reads the JSON report's tally rather than recomputing it,
  so the two cannot disagree about what a run found.
- **Rules the engine could not evaluate tie-break by rule id** in the console report's
  "Not evaluated" section when they appear on the same number of pages, rather than by the
  order they were encountered. Two runs of one site now order that section identically,
  which is the guarantee the rest of the reports already make.

### Removed

- Dead code: a Vite logger branch identical to its own `else`, two format type guards with
  no callers left, a flag parser that was another one duplicated verbatim, and the Astro
  integration's options interface, which restated the shared one field for field and is now
  an alias of it, so the Astro and Vite entries cannot drift apart.

## 0.3.0 — 2026-08-29

### Added

- **A Vite plugin**, `eaa-kit/vite`. One plugin rather than four: SvelteKit, Nuxt, Remix
  and Astro all build on Vite, so a plugin in the Vite config is a plugin in all of them.
  It audits in `closeBundle`, after the build has written its files, and fails the build on
  violations at or above the threshold.
- **The source file a failing element was written in**, not just the page that renders it.
  Route mapping names `app/page.tsx`; a header with a missing `alt` is written in none of
  the pages that show it. A literal from the failing markup — an image path, a link
  target, an id — is looked for in the project's own source, and the file is named only
  when exactly one contains it. Frameworks emit source positions only in development
  builds, and an auditor runs against production output; a literal survives every compiler.
- **What to check by hand.** Every rule the browserless engine cannot decide now carries
  the check a person would do, and every success criterion a link to its WCAG Understanding
  page. `--manual` prints the checks in the console report; the HTML report always
  includes them. Automated testing finds a minority of barriers, and this turns that
  disclaimer into the part of the report with the most work in it.

### Changed

- The Astro integration and the Vite plugin share one decision function. Both arrive at a
  finished build in a directory and have to decide whether it may proceed; only the hook
  name and the logger differed.

### Fixed

- **A browser that was never downloaded is reported as a step to run, not a crash.**
  `npm i -D playwright` does not fetch Chromium, so somebody who followed the install
  line exactly still landed here — and what they got was Playwright's advice boxed in
  ASCII, wrapped in a stack trace through eaa-kit's bundled internals, which reads as the
  tool falling over rather than as setup left to do. It is now four lines naming the
  command and the path the browser was looked for at, so a misdirected
  `PLAYWRIGHT_BROWSERS_PATH` is visible too. Launch failures that are not this are passed
  through untouched, because they are real faults and dressing them up as setup advice
  would send somebody off installing a browser they already have.

### Testing

- **Every subpath export is now imported from a real packaged install**, not merely checked
  for existence on disk. A file that ships and does not load fails inside somebody's build
  rather than in this repository, which is exactly how the browser-mode bugs of 0.2.x reached
  users.

- **The packaged CLI is now run the way an install runs it**, by `pnpm test:packaged` and
  on every CI job. Three browser-mode bugs reached users through this path in 0.2.1 and
  0.2.2, and none of them could have been caught here: the suite imports from `src/` and
  runs inside this repo, where Playwright sits next to the code. Nothing about that
  resembles the arrangement that broke. So the harness rebuilds the arrangement instead of
  describing it — a real `npm pack`, extracted somewhere that is not the project, with
  Playwright installed only in the project, which is what npx creates. It asserts the run
  finds a contrast violation, a rule the browserless engine cannot evaluate at all, so a
  silent fallback to jsdom fails the check rather than passing it quietly.

  Each of the three fixes was reverted in turn to confirm the harness goes red: the
  resolution fix reproduces *needs Playwright* against a project that has it, the export
  fix reproduces *no chromium launcher* against a working install, and removing the launch
  guard hangs the run until the harness times it out.

### Not done

- **There is no Next.js plugin, deliberately.** Next has no stable hook that runs after a
  build writes its files: `next.config.js`'s `webpack` function is the usual place, and
  Next 16 defaults to Turbopack, which does not call it — confirmed by running a build
  with a config that logs from there, and it never printed. A plugin built that way would
  look wired up and silently never run, which for an accessibility check is worse than
  having none. `next build && eaa-kit audit`, or plain `eaa-kit audit`, always work.

## 0.2.2 — 2026-08-29

### Added

- The GitHub Action takes `url`, `allow-remote` and `max-pages`, so a site that renders on
  a server can be audited from CI. `--url` shipped in 0.2.0 and the Action had no way to
  reach it, which left the feature's main audience — anyone auditing in a workflow rather
  than a terminal — unable to use it. Leaving both `url` and `directory` empty lets
  eaa-kit work the project out, as it does on the command line.

### Fixed

- `--browser` also failed against a perfectly good install with *Playwright is installed
  but exports no chromium launcher*. Playwright is CommonJS, and whether `await import()`
  exposes its named exports depends on Node's static analysis of the file succeeding —
  which is not guaranteed and differs between versions. Where it does not, everything sits
  on `default`. Both shapes are read now, `@playwright/test` is accepted alongside
  `playwright` since it is what most projects install, and if something does resolve
  without a launcher the error names what was found instead of only that the tool is
  unhappy.

### Added

- Framework detection covers fourteen builders instead of two: Next.js, Nuxt, SvelteKit,
  React Router/Remix, Astro, Gatsby, Docusaurus, VitePress, Eleventy, Angular, Create
  React App, Hugo, Jekyll and Vite. Each knows where it writes browsable HTML, whether
  that takes extra configuration, and whether it can serve pages it never writes to disk
  — which is what decides whether `--url` is a real answer or a consolation.
- A custom output directory is read out of the framework's own config, so a Vite project
  with `outDir: 'www'` or an Astro one with `outDir: './built'` is found without being
  told. Read with a pattern rather than executed: a config file is code, and this runs
  before anything has decided the project is trustworthy.

### Changed

- `package.json` no longer describes this as a tool "for static sites". It has audited
  running ones since 0.2.0, and that string is what npm shows on the package page.
- The documentation matched the report as it was two versions ago: `docs/reports.md`
  described an HTML report organised by page, and `docs/audit.md` placed the issues
  section under a page listing that is now behind `--per-page`. `--per-page` and
  `eaa-kit init` were undocumented outside the README.
- `pnpm examples` holds the run timestamp still, so regenerating the checked-in examples
  produces a diff only when something actually changed. Every run used to rewrite the one
  field that varies on its own, which is how a real change hides in the noise.
- The example workflow points at `@v0` rather than `@v0.1.0`, which had been stale for
  four releases.

- The three lists that used to hold this knowledge — a flat array of output directories,
  a five-name dependency check, and the route conventions — are one registry. They
  disagreed, and none of them knew that `out/` belongs to Next.js and `_site/` to
  Eleventy.

- The HTML report leads with what to fix. A severity scoreboard, then the violations
  grouped by the element that causes them — with the source file where a router
  convention names one, and identical markup on three or more pages called out as likely
  one shared component. The page-by-page listing is still there, below.
- The scoreboard carries what could **not** be evaluated in the same row as the severity
  counts, at the same size. A row reading "0 critical, 0 serious" is the one place this
  document could mislead: on a real run that same result may mean six whole rule
  categories went unchecked, and a client reading only the top of the page would take it
  for a clean site.
- Every colour pair the new sections add was checked against the surface it sits on:
  seventeen pairs, worst 7.30:1, against the 4.5:1 that AA asks of text. Severity is
  still carried by the word as well as the colour.

## 0.2.1 — 2026-08-28

### Fixed

- `--browser` could not find Playwright when eaa-kit was run through `npx`, which is how
  most people run it. A bare `import('playwright')` resolves against this package's own
  location, and under npx that is a cache directory with no playwright in it — so somebody
  who had just installed Playwright into their project was told to install Playwright. It
  is now resolved from the audited project first, and only then from here.
- A browser that failed to launch left the loopback server listening, so the run hung
  instead of reporting the failure. The commonest way in is Playwright installed but
  `npx playwright install chromium` never run.
- Running the project's build printed Node's DEP0190 deprecation warning into the middle
  of the output. Windows needs a shell to run npm and pnpm, which are `.cmd` shims there,
  but passing an argument array alongside `shell: true` is what the deprecation is about;
  cmd.exe is now invoked explicitly with one command string.

## 0.2.0 — 2026-08-28

### Security

- `--url` re-checks the origin after every redirect. `parseEntryUrl` gates the entry point
  and the link and sitemap filters gate what is discovered, but a redirect was the one way
  out of the origin that neither of them saw: a loopback crawl redirected to an internal
  host or to the public internet followed it and audited what it found, which is precisely
  what `--allow-remote` exists to prevent. A page that lands off-origin is refused and
  reported as a failure, naming where it went.

### Breaking

- `eaa-kit audit` no longer defaults to `./dist`. With no directory and no `--url` it works
  the project out instead — see below. Naming a directory behaves exactly as before, and
  anything scripted as `eaa-kit audit ./dist` is unaffected.
- The console report leads with **Issues** and no longer prints the page-by-page listing
  unless `--per-page` is passed. Anything parsing that listing out of stdout needs the
  flag. The other three formats are unchanged.

### Added

- `eaa-kit audit --url http://localhost:3000` audits a running site instead of a build
  directory. Until now the tool read HTML off disk, which covers every static builder and
  none of the sites that render on a server and never write a file — Next.js without a
  static export, Nuxt, SvelteKit, Remix, anything behind a CMS. Those projects could only
  be audited by first producing an export, which many of them cannot.
- Pages are discovered from `sitemap.xml` when the site has one, and by following
  same-origin links either way — a sitemap listing three of forty pages should not stop
  the crawl at three. `--max-pages` (default 200) and `--max-depth` (default 3) bound it.
- `eaa-kit baseline --url …` records a baseline from a running site, so a served site can
  adopt the tool the same way a static one does.
- Crawling is loopback-only unless `--allow-remote` is passed, and `robots.txt` is
  honoured unless `--ignore-robots` is. A tool that fails builds should not be one flag
  away from crawling production, or somebody else's site, out of CI.
- A URL that could not be fetched is named and counted, never silently skipped: a crawl
  that quietly dropped half a site would report the other half as though it were whole.
- `--browser` works with `--url`, navigating Chromium at the real URL rather than serving
  a copy of the markup back from disk.

- `eaa-kit audit` with no arguments works out what to audit. It looks for a build
  directory that exists and holds HTML; failing that it runs the project's own build and
  looks again; and failing that — a site that renders on a server and emits no browsable
  HTML at all — it starts the project's server, crawls it, and stops it again. `--no-build`
  turns all of it off, and naming a directory or passing `--url` skips it.
  `./dist` is no longer the default, because it was only ever right for some projects and
  silently wrong for the rest.

- An **Issues** section groups violations by the element that causes them, across the
  whole site. On a site built from components one broken header reappears on every page
  that renders it, and a page-by-page report never says those seven findings are one line
  in one file. This one does: *9 violations across the site come from 3 distinct
  elements*, worst first, then by how far each reaches. Identical markup on three or more
  pages is called out as likely one shared component.
- Findings name the source file that produced the page — `index.html  app/page.tsx` —
  derived from the router's own conventions rather than a build manifest, so it does not
  depend on framework internals. Next.js app and pages routers, Nuxt, Astro and
  SvelteKit. A dynamic route serves many paths, so it is left unmapped rather than
  guessed at; a wrong file is worse than none.

- `eaa-kit init` writes an `eaa.config.json`. `audit` needed no arguments; `statement`
  still needed a config file whose schema you had to go and read first, which made
  "install it and run it" true of one half of the tool and false of the other. It asks
  only for what it cannot know, takes the site name and URL from `package.json`, and
  refuses to overwrite a config that is already there. What it writes is
  `partially-compliant`, never `compliant`: it is written before any audit has run.

### Removed

- zod, which was 6.4 MB of a 37 MB install for three closed schemas — the config file,
  the JSON report and the baseline — each already wrapped in hand-written error messages.
  `src/schema.ts` does what those three need and no more: an install is now **31 MB**, and
  the call sites did not change. The one place that needed an input type distinct from the
  parsed one, `defineConfig`, writes it out rather than inferring it — it is the type
  people see while filling the file in, so it is worth being readable.

### Changed

- The JSON report's `target` carries `source` (what was audited) and `kind`
  (`directory` or `url`). `directory` never holds a URL — under `--url` it is `null` — so
  a consumer written against `schemaVersion` 1 sees exactly what it always did. The
  version stays at 1 on that reasoning: crawls did not exist under 1, so no report shape
  that version could already produce has changed.
- The console report now leads with **Issues** and prints the page-by-page listing only
  under `--per-page`. The listing is the same information keyed the other way round, and
  on a fifty-page site it buries what somebody actually needs. On a seven-page fixture the
  default report is 49 lines against 107.
- The message for a build directory with no HTML in it now looks at what the project
  actually has, and says what to do about it: an `out/` that already exists, a Next.js
  config with no `output: 'export'` in it, an export configured but never built, a Nuxt
  project, or any other build directory lying around. Where a static export cannot work,
  it points at `--url` rather than leaving the reader with advice that cannot apply.
- A directory that does not exist gets the same guidance as one holding no HTML. They are
  the same mistake to whoever typed the path, and the missing-directory case — which is
  what somebody sees pointing the tool at `./dist` in a Next.js project — previously got
  only a generic pointer back at `./dist`.
- The audited target named in reports is now what was actually audited. A `--url` run
  recorded `./dist`, the directory default it never read.

## 0.1.1 — 2026-08-28

### Fixed

- `engines.node` was `>=22.22.2`, which promised support for the odd-numbered Node
  release lines. jsdom supports only the even-numbered ones, so installing on Node 23 or
  25 produced an `EBADENGINE` warning naming jsdom rather than eaa-kit. The range is now
  `^22.22.2 || ^24.15.0 || >=26.0.0`, matching what the dependency actually supports.
- `pnpm smoke` passed its glob patterns in single quotes, which `cmd.exe` does not treat
  as quotes, so on Windows the patterns arrived with the quotes attached and matched
  nothing. The Astro build test invoked the extensionless `node_modules/.bin/tsdown`,
  which `execFile` cannot run on Windows. Both are fixed, and CI now runs the whole suite
  on Windows and macOS as well as Linux rather than inferring cross-platform behaviour
  from reading the path handling. That job immediately caught two more test bugs: a
  `file:` URL's `pathname` was used as a filesystem path, which on Windows is
  percent-encoded and carries a leading slash before the drive letter, and the Astro
  build test spawned a `.CMD` shim that Node refuses to run without a shell. The library
  itself was correct in both cases — it uses `fileURLToPath` throughout.

### Changed

- A directory that exists but holds no HTML now says which directory to use instead, and
  names the static export when it finds a Next.js or Nuxt config. `./dist` is the default
  because most static builders emit it, and it is wrong for every framework that does not
  — the old message left the reader no way to tell those apart.
- `docs/audit.md` gained a section on which directory to point the tool at, and one on
  what memory a large site needs: jsdom's DOMs are not reclaimed as fast as the loop
  produces them, so peak memory follows the largest heap one thread holds. 800 pages runs
  out of a 1 GB heap under `--concurrency 1` and completes on the threaded default, since
  each worker is a separate isolate.

## 0.1.0 — 2026-08-28

First release. Everything below is new, so it is written as what the tool does rather than
as a list of changes to something that came before.

### Auditing

- `eaa-kit audit [dir]` globs the HTML out of a build directory, parses it with jsdom and
  runs axe-core against it. No browser download, and nothing is fetched or executed.
- Rules the browserless engine structurally cannot decide — colour contrast, target size,
  computed overflow — are reported as **not evaluated** with the reason, never as passing,
  whichever bucket axe-core put them in.
- axe-core's four result categories are kept apart everywhere. `passes` is the only one
  that is evidence of anything, and `inapplicable` is never added to it.
- `--browser` audits in real Chromium instead, over a loopback server so that root-
  absolute asset paths resolve and the site's own JavaScript runs. Playwright is an
  optional peer dependency; the default path never downloads a browser.
- `--fail-on <impact>` sets the lowest impact that fails the run. A violation axe-core did
  not classify counts at every threshold.
- Pages are audited across worker threads, chosen from the estimated work and the
  machine's core count. `--concurrency <n>` overrides it; `1` runs in one thread. Output
  is byte-identical either way.
- Exit codes: `0` clean, `1` violations at or above the threshold, `2` the run reached no
  verdict.

### Baselines

- `eaa-kit baseline [dir]` records the violations a build already has, and
  `eaa-kit audit --baseline <file>` fails only on the ones it does not list.
- An accepted violation is still reported, in every format, and never becomes a pass. A
  page whose violations were all accepted is reported as having no *new* violations.
- Matching is exact: same page, same rule, same element. Entries that no longer match are
  reported so the file shrinks; `--expires-on` makes an acceptance temporary.
- Baseline file `schemaVersion` 1.

### Statements

- `eaa-kit statement` writes a Barrierefreiheitserklärung from `eaa.config.{ts,mts,js,mjs,json}`.
- Austria, Switzerland and Germany, in German and English, as Markdown or HTML. Each
  country's template names its own statute and supervisory body; the Swiss one says the
  BehiG is not an EAA transposition and that Switzerland has no market surveillance
  authority for private websites, rather than inventing one.
- Covers the sections the EU model requires: conformance status, non-accessible content
  with a reason for each barrier, feedback mechanism, enforcement procedure, and the date
  it was prepared.
- `--audit <report>` lists the barriers a JSON report found. Their descriptions are
  axe-core's, in English, and each entry says so and asks to be rewritten.

### Reports

- `--format console | json | sarif | html`.
- JSON is a versioned public contract at `schemaVersion` 1. Deliberately excluded:
  absolute filesystem paths, per-page timings, and raw axe-core tags.
- SARIF 2.1.0 for GitHub code scanning, with fingerprints derived from the rule, selector
  and markup rather than the file path, so moving a page does not close one alert and open
  an identical one. Baselined violations are emitted as `suppressions`.
- HTML is one self-contained page with no assets and no scripts, for sending to whoever
  has to fix the site. It is audited by eaa-kit's own engine in the test suite.
- Output is deterministic apart from the timestamp, so two reports of the same build diff
  cleanly.

### Running it in a build

- An Astro integration at `eaa-kit/astro` audits the output in `astro:build:done` and
  fails the build. Astro is an optional peer dependency and is never imported at runtime.
- A composite GitHub Action builds, audits, uploads the SARIF log and then fails the job,
  in that order, so the alerts are in place even when the audit fails.

### Known limits

- Automated testing finds a minority of accessibility barriers. Nothing this tool produces
  is a compliance statement, and every document it writes says so in its own words.
- Content inside iframes is not audited, and a client-rendered page has little in its
  built HTML for the browserless engine to see. `--browser` closes the second gap.
