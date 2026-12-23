# Auditing a build

`eaa-kit audit` globs the HTML out of a build directory and checks it against WCAG 2.2 AA
with axe-core. This page covers the command, both engines, and how to read what it returns.

```bash
eaa-kit                          # first run: find the site, audit it, write a report
eaa-kit audit                    # works out what to audit
eaa-kit audit ./dist             # or say so
```

## The first run

`eaa-kit` with no command needs no config file, no flags and no setup. It finds the site
the way `audit` does (below), audits it, and prints the console report. It also writes the
HTML report to `.eaa-kit/report.html`, a page you can open, keep, and send to whoever owns
the site. Then it says what it worked out about the project and what to run next:

```
What eaa-kit found about this project
  Site       dist/ (Astro), 12 pages
  Language   pl-PL → a statement under Poland's law
  Address    https://sklep.pl
  Report     file:///…/.eaa-kit/report.html

Next
  eaa-kit init            write the config for your statement, with Poland filled in
  eaa-kit baseline        accept today's findings; later runs fail only on new ones
  eaa-kit audit --watch   check again on every build while you fix things
  eaa-kit checklist       the 34 criteria no automated test can check
```

The language and address come from the site itself: `<html lang>` and the canonical link on
its home page. `eaa-kit init` offers them as its defaults. A language tag suggests a country
and does not decide one. `de` could be Germany, Austria or Switzerland, and the country
whose law applies depends on where you sell, so `init` still asks.

Nothing is written into the project except under `.eaa-kit/`, which also gets a `.gitignore`
so the report and the cache stay out of version control. A folder where no site is found is
left untouched. Exit codes are those of `audit`.

## With no arguments

`eaa-kit audit` on its own works out what this project needs, in three steps.
`eaa-kit detect` shows what it would decide, and why, without doing any of it.

1. **A build that already exists.** The framework's own output directory first (`out/`
   for a Next.js export, `_site/` for Eleventy, `site/` for MkDocs, whatever the config
   file names), then `dist/`, `out/`, `build/`, `_site/`, `public/` or `.output/public/`,
   whichever first holds HTML. Holding HTML is the test, not merely existing — `.next/`
   exists after any Next.js build and holds no browsable page, and `public/` exists in
   most projects and holds assets. `storybook-static/` is never counted: a component
   catalogue is not the site.
2. **The project's own build.** Nothing built yet, so it runs the `build` script rather
   than telling you to go and do it and come back.
3. **The project's server.** Built and still no HTML anywhere means the site renders on a
   server. It starts `start`, `preview` or `serve` on a free port, crawls what that serves,
   and stops it again afterwards. For **Next.js** it reads the build's own manifests for
   the list of pages, so a page nothing links to is still audited, and a dynamic route
   with no prerendered pages is named as not audited rather than silently missed. It
   respects `basePath` and i18n locales, serves a standalone build with its own
   `server.js` when the static files are beside it, and never uses `next dev`.

A folder with no `package.json` and HTML files at its top level is a site written by hand,
and is audited where it stands.

**The package manager** is the one the project states: corepack's `packageManager` field
first, then the lockfile — `pnpm-lock.yaml`, `yarn.lock`, `bun.lock` or `bun.lockb`,
`deno.lock`, `package-lock.json` — looked for up to the repository root, so an app inside
a monorepo uses the workspace's.

**In a monorepo** (pnpm, yarn or npm workspaces, Turborepo, Nx, Lerna), run from the root,
it looks for the packages that are sites. One site is audited as though the command had
been run inside it. Several are listed with the command for each, since auditing them
together would mix their pages into one report; `init` asks which one to set up.

**A single-page app's shell** — an `index.html` holding an empty `<div id="root">` and a
script — has nothing in it until the script runs, and the browserless engine does not run
scripts. Rather than audit the empty div and report the site clean, such a page is set
aside and [named as not audited](reports.md#completeness); a build that is only a shell
stops with the command to audit it in a browser, `--browser`, which runs the script.

Naming a directory or passing `--url` skips all of it, and `--no-build` stops it running
anything, leaving step 1 only.

Steps two and three run your project's own scripts. That is what a build-time tool does —
the Astro integration already audits from inside a build — but it is announced as it
happens, and `--no-build` turns it off.

### `eaa-kit detect`

```
$ npx eaa-kit detect
Framework        Next.js  (package.json depends on next)
Package manager  pnpm  (found pnpm-lock.yaml)
Next.js pages    5 listed by the build  (not listed, rendered on request: /user/[id])

An audit would run pnpm run build, start the site with pnpm run start, and crawl the pages its build lists.
  → npx eaa-kit
```

Nothing is built, started or written. `--json` prints the same as data, which is also the
thing to paste into an issue when the answer is wrong.

### `eaa-kit doctor`

Everything this tool needs in a project, on one screen, each problem followed by the
command that fixes it: the Node.js version, whether the project's package manager is
installed, what detection makes of the site, the config and whether it parses, a GitHub,
GitLab or Bitbucket pipeline that runs eaa-kit, the baseline and any expired entries in
it, and Playwright with Chromium for `--browser`. It exits 2 only for what stops an audit
from running; a missing config, pipeline or baseline is advice.

## Auditing a running site

```bash
eaa-kit audit --url http://localhost:3000
```

Fetches the pages instead of reading them, which is the only way to reach a site that
renders on a server and never writes HTML to disk — Next.js without a static export,
Nuxt, SvelteKit, Remix, anything behind a CMS. Everything downstream is unchanged: the
same rules, the same four result categories, the same reports, baselines and exit codes.

Pages are found from `sitemap.xml` when the site has one, and by following same-origin
links either way — a sitemap listing three of forty pages would otherwise be worse than
no sitemap at all. `--max-pages` (default 200) and `--max-depth` (default 3) bound it, and
a crawl that stopped early says so.

| Flag | |
| --- | --- |
| `--url <url>` | entry point; the crawl stays on its origin |
| `--max-pages <n>` | stop after this many pages (default 200) |
| `--max-depth <n>` | how far from the entry URL to follow links (default 3) |
| `--allow-remote` | crawl a host that is not localhost |
| `--ignore-robots` | crawl paths `robots.txt` disallows |
| `--redirects <mode>` | when the URL [redirects to another site](#when-the-url-redirects-somewhere-else): `ask` (default), `follow` or `stop` |

### When the URL redirects somewhere else

Before crawling, the entry URL is fetched one redirect at a time, so the run knows where it
really leads before it audits anything. A site that redirects to another one is the
case this is for:

```
$ eaa-kit audit --url https://www.gtainside.de --allow-remote
error https://www.gtainside.de/ redirects to https://www.gtainside.com/ (301), which is a
      different site, so nothing was audited.
  → eaa-kit audit --url https://www.gtainside.com/ --allow-remote  audit the address it leads to
  → eaa-kit audit --url https://www.gtainside.de/ --allow-remote --redirects follow  or follow it on every run
```

- **`ask`**, the default, asks at the terminal whether to audit the new address instead.
  With nobody at the terminal, in CI for example, the answer is no, and the run stops as
  above.
- **`follow`** goes on to the new address without asking.
- **`stop`** never goes on, not even to the same site at another address.

A redirect within the same site is followed under `ask` and `follow` without a question.
The same site means the same host, give or take a leading `www.`, over http or https.

**A redirect the run followed is in every report.** Four report formats say it:

- the console report lists both addresses above the counts;
- the HTML report has a *Redirected* row under what was audited;
- the JSON report records it as `completeness.entryRedirect`;
- the SARIF log records it as the `entryRedirect` run property.

A reader who asked for one site and is reading about another finds that out before the
first finding. The destination has to pass the same `--allow-remote` gate as the entry, so
a local URL cannot redirect its way onto the internet. `redirects` in the config's `audit`
block sets the mode for every run.

### Sites behind a login or a preview protection

The two places small teams actually stage work both refuse anonymous requests: a preview
deployment, which every host protects by default, and a CMS staging site behind basic auth
or a session cookie. Both are reachable:

```bash
eaa-kit audit --url https://preview.example.com --basic-auth user:password
eaa-kit audit --url https://staging.example.com --header "Cookie: session=$SESSION"
eaa-kit audit --url https://preview.example.com --header "X-Vercel-Protection-Bypass: $TOKEN"
```

`--header` may be repeated, and `--basic-auth user:password` is sugar for the `Authorization`
header you would otherwise base64 by hand. They go on every request the run makes — pages,
`robots.txt` and the sitemap — because a site that needs credentials needs them for all
three, and a crawl that loses the sitemap quietly audits less. Under `--browser` they are set
on the browser context, so stylesheets and images load too; a protected page audited without
its CSS is a page audited wrong.

**A sign-in page in front of the site stops the run instead of being audited.** A tool
that is not looking audits the login form, reports it as the site, and hands back a clean
result for pages it never saw. So the entry URL is checked before the crawl, and the run
stops, with exit 2, when any of these shows that a sign-in wall is there:

- the server answers **401** or **403**;
- the entry redirects to a **known identity provider**, such as Google, Microsoft, Okta,
  Auth0, Cognito or Apple;
- it redirects to a page that is a **sign-in page by name**: `/login`, `/sign-in`, `/sso`,
  `/wp-login.php`, `/users/sign_in`, `/anmelden` and the like;
- it redirects to a page with a **password field** on it.

```
error https://staging.example.com/ is behind a sign-in wall: it sends visitors to a
      sign-in page at https://staging.example.com/users/sign_in.
  eaa-kit will not audit a sign-in form as though it were the site, so nothing was audited.
  → eaa-kit audit --url https://staging.example.com/ --header "Cookie: <session>"
```

A 401 points at `--basic-auth` instead. When credentials were sent and the wall is still
there, the message says they were not accepted. On the way through the redirects, the
credentials are only sent while the chain stays on the entry's origin, so a hop to an
identity provider never receives them.

The walls that only show once the crawl is under way are still caught: several requested
pages all answering at one address, or a whole crawl coming back as the one page it was
redirected to. Those pages are recorded as never reached, so the report cannot come back
complete. When the page they landed on has a password field, the warning and the report
call it a sign-in page. Otherwise they say it only looks like one, because a one-page
site looks the same from here.

Ordinary redirects are left alone: a locale prefix on the entry, trailing-slash
normalisation, anything where each URL lands somewhere of its own.

**These are credentials, and the tool never writes one down.** Nothing reaches a report, a
baseline, a SARIF log or the completeness record, and a malformed `--header` is reported by
name rather than by echoing what you typed — a bad flag in CI would otherwise print a token
into a log.

**There is no `headers` key in `eaa.config`.** That file is committed, and a token in it is a
token in the repository. Pass them as flags, letting the shell expand a variable, or use the
GitHub Action's `headers` and `basic-auth` inputs, which read from `secrets`.

**Only localhost, unless you say otherwise.** A tool that fails builds should not be one
flag away from crawling production, or somebody else's site, out of CI, so a non-loopback
host is refused until `--allow-remote` is passed. `robots.txt` is honoured either way
unless `--ignore-robots` says not to.

The origin is re-checked after every redirect, not only at the entry point. A redirect is
the one way out of the origin that neither the link filter nor the sitemap filter sees, so
a page that lands somewhere else is refused and reported rather than audited — a crawl of
`localhost` cannot be redirected onto a host you did not ask for. Redirects that stay on
the origin, such as the trailing-slash ones most servers issue, are followed normally and
the page is reported at the URL it ended up on.

A URL that could not be fetched is named and counted rather than skipped — a crawl that
quietly dropped half a site would report the other half as though it were the whole
thing. Anything that comes back as something other than HTML is refused for the same
reason: auditing a JSON endpoint as markup produces findings about a document that was
never a page.

`--browser` works here too, and navigates Chromium at the real URL rather than serving a
copy of the markup back from disk.

`eaa-kit baseline --url …` records a baseline the same way, so a served site can adopt
the tool exactly as a static one does.

## Which directory to point it at

eaa-kit reads `.html` files off disk. It never starts your dev server, never crawls a URL
and never fetches anything, so the directory has to be one your build has already filled
with real HTML. `./dist` is only the default because that is what most static builders
emit; it is not special.

| Builder | Directory | Note |
| --- | --- | --- |
| Astro, Vite, Vue CLI, Parcel, Rsbuild, Rspack, Ember, Qwik | `dist/` | ready as built; an app shell needs `--browser` |
| SvelteKit (static), Nuxt (generate), SolidStart, TanStack Start | `build/`, `.output/public/` | ready as built |
| Analog | `dist/analog/public/` | ready as built |
| Angular 17+ | `dist/<project>/browser/` | ready as built |
| Eleventy, Jekyll, Quarto | `_site/` | ready as built |
| Hugo, Hexo, Zola, Gatsby | `public/` | ready as built |
| Docusaurus, Create React App | `build/` | ready as built |
| VitePress | `.vitepress/dist/` | ready as built |
| MkDocs | `site/` | ready as built |
| Sphinx | `_build/html/` | ready as built |
| mdBook | `book/` | ready as built |
| Pelican | `output/` | ready as built |
| Next.js | `out/` | **only with `output: 'export'`**; otherwise it is served, see below |

A directory set in the framework's config (`outDir`, `distDir`, `site_dir`, `output-dir`,
`build-dir`, `public_dir`, `OUTPUT_PATH`, `outputDir`) is read, never executed, and tried
first.

**Next.js does not write HTML to `dist/`.** A default `next build` produces `.next/`, which
holds the server bundle rather than a browsable site. `eaa-kit audit` with no directory
handles that itself: it builds, starts `next start`, and crawls every page the build's
manifests list. With `output: 'export'`, the files in `out/` are audited instead.

A run that reports `No HTML files found` means the directory exists but holds no `.html` —
almost always the wrong directory rather than a clean site.

Output from the test fixtures in this repository, which carry known violations:

```
eaa-kit audit 5 pages · jsdom (browserless)
passed = checked and met · not applicable = nothing to check

about/index.html
  ✓ no violations
    6 passed · 53 not applicable · 4 not evaluated

blog/post-1.html
  ✓ no violations
    4 passed · 55 not applicable · 4 not evaluated

drafts/draft.html
  ✓ no violations
    4 passed · 55 not applicable · 4 not evaluated

index.html
  ✗ image-alt critical, WCAG 1.1.1
      Images must have alternative text
      img
        <img src="/assets/logo.svg">
  ✗ html-has-lang serious, WCAG 3.1.1
      <html> element must have a lang attribute
      html
        <html><head> <title>Startseite</title> </head> <body> <img src="/assets…
  ✗ link-name serious, WCAG 2.4.4 4.1.2
      Links must have discernible text
      a
        <a href="/about/"></a>
  ? bypass needs manual review, WCAG 2.4.1
    3 passed · 51 not applicable · 1 to review · 5 not evaluated

legacy.htm
  ✓ no violations
    4 passed · 55 not applicable · 4 not evaluated

Summary
  3 violations on 1 of 5 pages (3 elements)
  3 at or above serious (--fail-on serious)
  1 rule needs manual review

Not evaluated
  This engine reached no verdict on these.
  They are never reported as passing.
  · color-contrast 5 pages, WCAG 1.4.3
      needs rendered foreground and background colours
  · link-in-text-block 5 pages, WCAG 1.4.1
      needs rendered colours and text decoration
  · no-autoplay-audio 5 pages, WCAG 1.4.2
      needs media duration, and media is never loaded
  · scrollable-region-focusable 5 pages, WCAG 2.1.1 2.1.3
      needs computed overflow
  · target-size 1 page, WCAG 2.5.8
      needs element geometry; every box is 0x0 without layout
```

That run exits 1.

The report goes to stdout and progress goes to stderr, so it can be piped without the
chatter coming along.

## Flags

| Flag | Default | Meaning |
| --- | --- | --- |
| `--include <globs...>` | `**/*.html`, `**/*.htm` | Glob patterns to audit, relative to `dir` |
| `--exclude <globs...>` | `node_modules`, `.git` | Glob patterns to skip |
| `--base-url <url>` | — | Audit pages under their real site URL instead of `file://` |
| `--fail-on <impact>` | `serious` | Lowest impact that fails the run |
| `--format <format>` | `console` | `console`, `json`, `sarif`, `html` or `markdown` |
| `--output <path>` | stdout | Write the report to a file; parent directories are created |
| `--summary <path>` | — | Also write the Markdown summary there, e.g. `$GITHUB_STEP_SUMMARY` |
| `--browser` | off | Audit in real Chromium instead of jsdom |
| `--concurrency <n>` | from page and core count | Pages to audit at once — threads without `--browser`, tabs with it; `1` turns both off |
| `--fast` | off | Skip the rules the browserless engine cannot decide, rather than running them and discarding the answer |
| `--baseline <path>` | — | Accept the violations recorded in this file; fail only on new ones |
| `--no-cache` | on | Audit every page, reusing nothing an earlier run measured |
| `--header <header>` | — | Send this header with every request, e.g. `"Authorization: Bearer …"`. Repeatable |
| `--basic-auth <user:password>` | — | Send an `Authorization` header for basic auth |
| `--review <path>` | — | [What a person checked](review.md), for the criteria no engine reaches |
| `--review-max-age <days>` | — | Stop counting review entries older than this |
| `--config <path>` | searched for | Take defaults from this config file rather than the one found by searching |
| `--watch` | off | [Audit again](#watching-a-build) whenever the build directory changes, until Ctrl-C |

Dot directories such as build caches are skipped by default. `--include` and `--exclude`
replace the defaults rather than adding to them.

## Defaults from eaa.config

A project that runs the same six flags on every invocation can write them down once. The
config file [the statement command already uses](statement.md#the-config-file) takes an
`audit` block, found by walking up from the working directory, and `baseline` reads it too:

```jsonc
{
  "audit": {
    "dir": "build",
    "include": ["**/*.html"],
    "failOn": "critical",
    "browser": true,
    "concurrency": 4
  }
}
```

```bash
eaa-kit audit                       # build/, in Chromium, failing on critical
eaa-kit audit --fail-on serious     # the same run, at a threshold you asked for now
```

**A flag typed on the command line wins.** The file is what the project usually wants; a
flag is what somebody wants on this run, and a config that could not be overridden would
make a one-off `--browser` check impossible without editing a committed file.

Everything in the block is optional, and the whole block is: `audit` works in a project
that has no config file, as it always has. A file written for the statement alone is not
required to grow one, and a file with nothing but an `audit` block is valid — the rest of
the schema is required by `statement`, which is the command that publishes a document.

| Key | Same as |
| --- | --- |
| `dir` | the positional argument, which wins over it |
| `include`, `exclude`, `baseUrl`, `url`, `sitemap`, `redirects`, `maxPages`, `maxDepth` | the flags of those names |
| `allowRemote`, `ignoreRobots` | `--allow-remote`, `--ignore-robots` |
| `failOn`, `format`, `output`, `baseline` | `--fail-on`, `--format`, `--output`, `--baseline` |
| `reportLang` | `--report-lang` |
| `browser`, `fast`, `concurrency` | the engine flags |
| `perPage`, `manual`, `coverage` | the console report's three extra sections |
| `review`, `reviewMaxAge` | `--review`, `--review-max-age` |
| `build` | `false` is `--no-build` |
| `cache` | `false` is `--no-cache` |

`baseline` reads the keys that mean the same thing to it — the page selection and the
engine — and not the ones that do not. `output` is where the report goes for one command
and where the baseline goes for the other, so it is never carried across; `format`,
`failOn` and `baseline` describe a verdict `baseline` does not reach.

### `--fail-on <impact>`

`minor`, `moderate`, `serious` (default) or `critical`. Any violation at or above the
level fails the run.

Violations below the threshold are still reported; they just do not fail the build, and
the summary says why rather than leaving you to guess:

```
Summary
  1 violation on 1 of 1 page (1 element)
  none at or above serious (--fail-on serious), so this run passes
```

Raising the threshold on the run shown above narrows what counts:

```
Summary
  3 violations on 1 of 5 pages (3 elements)
  1 at or above critical (--fail-on critical)
  1 rule needs manual review
```

A violation axe-core did not classify counts at every threshold. A missing impact is a gap
in what we know, not evidence that the failure is harmless.

### `--base-url <url>`

Without it, pages are audited under a `file://` URL derived from their path. With
`--base-url https://example.com`, `about/index.html` is audited as
`https://example.com/about/index.html`, which is how relative links resolve in the report
and in the JSON document's `url` field.

### `--per-page`

Prints every page and its result under the issues. Off by default — see [The Issues
section](#the-issues-section). The other three formats are unaffected: JSON, SARIF and
HTML have always carried every page.

### `--manual`

Prints, for each rule this engine could not evaluate, the check somebody does by hand and
a link to what the criterion actually requires.

```
· color-contrast 7 pages, WCAG 1.4.3
    needs rendered foreground and background colours
    Open the page and check text against its background with a contrast
    checker. Body text needs 4.5:1, and large or bold text 3:1. Check the
    states too — hover, focus, visited, disabled and placeholder text are
    the ones usually missed.
    or run again with --browser
    1.4.3: https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html
```

Automated testing finds a minority of accessibility barriers, and this tool says so
everywhere. Saying so is not much use on its own: a reader told six rules "could not be
evaluated" is left knowing there is a gap and not what to do about it. This is the rest of
the work, written as something to do rather than a restatement of the criterion.

The links to the WCAG Understanding pages print either way — they are one line. The checks
are behind the flag because they are a paragraph each, and somebody re-running an audit
they already understand does not need them every time. **The HTML report always includes
them**, since that one is read once by whoever is deciding what to do.

### `--format` and `--output`

`--format` selects what is produced; `--output` decides where it goes. Colour is dropped
when the console format is written to a file.

```bash
eaa-kit audit ./dist                                      # console, to the terminal
eaa-kit audit ./dist --format json --output a11y.json     # JSON, to a file
eaa-kit audit ./dist --format sarif --output a11y.sarif   # SARIF, for code scanning
eaa-kit audit ./dist --format html --output a11y.html     # a report you can send someone
eaa-kit audit ./dist --format markdown                    # a summary for a CI job or a PR

# SARIF for code scanning, and the summary on the job page, from one run:
eaa-kit audit ./dist --format sarif --output a11y.sarif --summary "$GITHUB_STEP_SUMMARY"
```

### `--fast`

The browserless engine runs every rule and then throws some of the answers away.
Colour contrast is computed against a stylesheet jsdom never fetched, target size against
boxes that are all 0x0, and
[what this engine cannot tell you](#what-the-browserless-engine-can-and-cannot-tell-you)
explains why those verdicts are discarded rather than reported. `--fast` switches those
rules off instead of running them.

They are not cheap. Colour contrast is the most expensive rule axe-core has, and skipping
the set is 14-19% of the work on a page — 8-10% of a whole run, once the fixed cost of
starting up is counted in.

**What does not change** is the verdict. Every skipped rule is still reported as *not
evaluated*, with the same reason, and every WCAG criterion still lands in the same bucket:
a criterion this run could not reach still reads as unreached, and a skipped rule never
becomes a pass. The tests assert the coverage view is criterion-for-criterion identical.

**What you lose** is the element list. A rule that runs can say *which* elements it could
not decide — the paragraphs whose contrast needs checking, the controls whose size does —
and those are exactly the elements a person has to look at by hand. A rule that never ran
cannot name them. If you use the report to drive manual checks, that list is the point,
and `--fast` is not for you.

So: worth it on a run whose job is to fail a build on real violations, and not worth it on
a run somebody is going to read.

It has no effect with `--browser`, which can decide those rules for real, and says so
rather than ignoring the flag quietly.

```bash
eaa-kit audit ./dist --fast          # a CI gate
eaa-kit audit ./dist                 # a report somebody will read
```

### `--concurrency <n>`

Both engines audit several pages at once, and this flag sets how many for either.

The browserless engine audits pages across worker threads. Roughly 80% of a page's audit
time is spent inside axe-core with the CPU pinned, so this is the one place where more
cores actually buy something. On a 4-core machine, over 100 pages of a typical marketing
site:

| Threads | Total | Per page |
| --- | --- | --- |
| `--concurrency 1` | 19.9 s | 199 ms |
| 3 (the default here) | 10.0 s | 100 ms |

How many threads are used is decided from how much work the run looks like, not from the
page count: five pages of a real site are worth threading and forty pages of stubs are
not, and what separates them is how much markup there is to walk. Below roughly half a
second of estimated work the run stays on one thread, where a worker would spend longer
loading jsdom than it saves; above it, one worker per ~1.6 s of work, capped at eight and
at one fewer than the core count. A two-core machine never threads. `--concurrency <n>`
overrides all of it, and `--concurrency 1` is the single-threaded path.

Threads change how long the audit takes and nothing else. Pages are reported in the order
they were collected rather than the order they finished, so two runs of the same build
produce byte-identical reports — a test asserts that the threaded and single-threaded
runs agree page for page.

`--browser` uses the same flag, for open tabs rather than threads. The bottleneck there is
the opposite one — a real browser fetches the stylesheets, fonts and images a visitor
would, and spends most of a page waiting on them rather than on the CPU — so waiting on
four at once is close to free. Over 24 pages of a styled site:

| Tabs | Total |
| --- | --- |
| `--concurrency 1` | 17.9 s |
| 4 (the default) | 7.7 s |

The default is four rather than more because each open page holds a document tree, its
decoded images and its own copy of axe-core, and Chromium's memory is the limit rather
than cores. The reports are identical either way: a test asserts that runs at 1, 4 and 8
tabs agree page for page and keep the pages in the order they were collected.

Threads also decide how much memory the run needs, which matters on a large site. jsdom
builds a full DOM per page and axe-core walks it, and V8 does not reclaim that as fast as
the loop produces it, so peak memory tracks the largest heap any one thread has to hold
rather than the size of the build. Each worker is a separate isolate with a heap of its
own, so spreading the pages out lowers the peak:

| 800 pages, 8.3 MB of HTML, 1 GB heap cap | Result |
| --- | --- |
| `--concurrency 1` | out of memory |
| default (3 threads here) | completes |

`--concurrency 1` also gives up the per-page time limit, which is worth knowing before
reaching for it. A document can hold a thread rather than yielding — jsdom's parse and
axe-core's walk are both synchronous — and the only thing that stops work like that is
killing the thread doing it. That is the worker pool's job, so a run with no workers has
no hard ceiling and a pathological page can stall it. The 32 MB per-page limit is what
bounds the damage in that case, and a machine with too few cores to spare one is in the
same position.

The default is the safe one; `--concurrency 1` is the setting to be careful with on a big
site in a memory-capped container. If a run does die with *JavaScript heap out of memory*,
raise the thread count before anything else, then `NODE_OPTIONS=--max-old-space-size=4096`,
then split the run with `--include`.

## Auditing only what changed

A run keeps what it measured in `.eaa-kit/cache/`, one file per page, and the next run
reuses the result for any page whose markup is byte-identical. Nothing about it is
configured: it is on, `--no-cache` turns it off, and deleting the directory is always safe.

What it buys is most of a run that has nothing to do. The engine is loaded through a
dynamic import, so a run whose pages are all reused never imports jsdom at all — the
pages are read and hashed before anything decides an engine is needed, and a test asserts
that the engine is handed no pages rather than merely finding none. Twenty pages, medians
of five runs, from `pnpm bench` on a four-core Linux box:

| | |
| --- | --- |
| First run, nothing cached | ~2,520 ms |
| Second run, one page edited | ~1,060 ms |
| Second run, nothing edited | ~230 ms |
| `eaa-kit --version`, for scale | ~165 ms |

A page costs about 80 ms at the margin; everything before the first page costs about
900 ms, nearly all of it loading jsdom. That is the shape of the saving: a run that reuses
everything costs about what starting the process costs, and a run that re-audits one page
of twenty still pays the 900 ms once. The 65 ms between the reused run and `--version` is
axe-core, which is loaded either way — the console report's coverage table is computed from
axe's rule set, and that is as true of a reused result as of a fresh one.

Those numbers are from one machine on one afternoon. `pnpm bench` prints the same table for
yours.

**A reused result is never presented as a fresh one.** All four report formats count reuse
apart from auditing — the console and HTML reports name it in the run details, the JSON
report carries `completeness.reused` and a `reusedFrom` date on each page, SARIF carries
`pagesReused` — and `eaa-kit diff` refuses to call a reused page fixed, because this run
did not look at it. The verdicts themselves are real: an engine produced them, from markup
identical to today's, and a test asserts that a run reusing everything reports exactly what
the same run reports under `--no-cache`.

The cache is keyed on more than the markup. The tool's own version, axe-core's version, the
rule tags, the engine, `--fast`, the viewport, `--base-url`, the timeout and any
`--header` all form part of the key, and a mismatch in any of them discards the whole cache
rather than reasoning about which entries survived. Upgrading eaa-kit, switching to
`--browser` or adding a credential therefore re-audits everything, which is the only answer
that cannot be wrong.

Four things are deliberately never stored: absolute paths and URLs, which are facts about a
machine rather than a page; how long the audit took, which is not reproducible; whether a
baseline accepted a violation, which is re-decided on every run; and the result of a page
that could not be audited, because a timeout is one bad afternoon and freezing it would
make it permanent. Credentials are part of the key only as a hash, never as text — the same
line this tool holds for `eaa.config`. An entry that cannot be read is a miss, never a
stale verdict and never an error, and a cache directory that cannot be written at all
leaves the run correct and merely as slow as it would have been.

`.eaa-kit/` is in this project's `.gitignore` and should be in yours. Committing it would
not be unsafe, but it would be a large directory of facts about somebody else's checkout.

`eaa-kit baseline` does not use the cache and never has anything to say about it. A
baseline is a file somebody commits and then lives with for months, and it is worth the
1.2 seconds to build one from a run that looked at every page itself.

### Watching a build

```bash
eaa-kit audit ./dist --watch
```

Because unchanged pages come from the cache, a run is cheap enough to repeat on every save.
`--watch` audits once, then audits again whenever anything in the build directory changes,
and prints the report each time. Only the pages whose markup changed are audited again.
Keep your build tool's own watch running in another terminal; this watches what it writes.

- **Directories only.** `--watch` with `--url` is an error. A running site changes without
  writing anything this process can see, so watching it would really mean polling it.
- **No verdict.** A watch exits 0 when you stop it, whatever the last run found. Failing a
  build is what the one-shot run in CI is for.
- **No change is dropped.** A change that lands during a run starts another run as soon
  as that one finishes, so the report on screen is never for a build that has already
  been replaced.
- A directory that does not exist yet is waited for, and the page cache and an `--output`
  inside the build are not treated as changes.

## The Issues section

The console report leads with the violations grouped by the element that causes them:

```
Issues
  9 violations across the site come from 3 distinct elements.

  ✗ image-alt critical, WCAG 1.1.1
      Images must have alternative text
      <img src="/logo.png">
        on 3 pages:
          index.html  app/page.jsx
          leistungen.html  app/leistungen/page.jsx
          team.html  app/team/page.jsx
        identical on each — likely one shared component
```

The page-by-page listing is the same information keyed the other way round. It is the
right shape for working through one page and the wrong shape for deciding what to do, so
it is printed only under `--per-page`; on a fifty-page site it buries what somebody needs.
On a seven-page fixture the default report is 49 lines against 107.

The page-by-page listing is the truth; on a site built from components it is not the
work. One header with a missing `alt` reappears on every page that renders it, and
nothing in a per-page report says those findings are one line in one file. Elements are
matched on the rule, the selector and the markup — never the path — so the same element
on twenty pages is one entry with twenty places it shows up, and three or more is called
out as likely a shared component.

Rules are ordered worst first, then by how many pages they reach, so the top of the list
is what buys the most. An unclassified impact sorts with the most severe, on the same
reasoning as `--fail-on`.

**Source files.** Where the project uses a router convention, each page is named with the
file that produced it, read from the conventions themselves rather than from a build
manifest, so this does not break when a framework changes its internals.

| Recognised | Read from |
| --- | --- |
| Next.js, both routers | `app/`, `src/app/`, `pages/`, `src/pages/` |
| Remix / React Router | `app/routes/`, including flat routes (`blog.post.tsx`) |
| Nuxt | `pages/` |
| Astro | `src/pages/` |
| Starlight | `src/content/docs/` |
| SvelteKit | `src/routes/` |
| Gatsby | `src/pages/` |
| Docusaurus | `docs/`, under its default `/docs` base path |
| VitePress | `docs/` |
| Hugo | `content/`, including `_index.md` section pages |

Which convention applies is decided by what the project actually is, not by which directory
happens to exist: `src/pages` belongs to Next.js, Astro and Gatsby alike, so the dependency
in `package.json` picks between them.

A dynamic route like `app/blog/[slug]`, `blog.$slug.tsx` or `pages/[id].vue` serves many
paths and is left unmapped rather than guessed at — a wrong file is worse than none.

Two are deliberately not mapped. **Angular** keeps its routes in a TypeScript configuration
object rather than in the filesystem, and reading it would mean parsing or running project
code. **Eleventy and Jekyll** let a page set its own URL in front matter, so the file layout
is not the route; mapping their default convention alone would be right until somebody used
the feature, and quietly wrong after that.

## What to do about a finding

axe-core says what is wrong and links to a page explaining the rule. Neither is the fix, so
each finding carries three more things: who the barrier stops, what to change, and the
corrected form of **the markup that actually failed** rather than a textbook example.

```
  ✗ image-alt critical, WCAG 1.1.1
      Images must have alternative text
      A screen reader announces this image by its filename, or skips it entirely.
      Fix: Add alt text describing what the image conveys. If it is decorative and
      repeats adjacent text, use alt="" so it is skipped deliberately.
      → <img src="/assets/logo.svg" alt="What this image shows">
```

Where the fix genuinely differs by framework, it is given in that framework's idiom — where
`lang` actually lives in a Next.js, Nuxt, Astro, SvelteKit or Remix project is not the same
question as which attribute is missing. For most rules it does not differ, and the same
advice is given whatever built the site: a missing `alt` is a missing `alt` everywhere.

**Deterministic and offline.** No model, no API key, no network call. This tool sits next to
a document with legal weight, and a plausible fix that is wrong is a worse failure here than
no fix at all — somebody would paste it, the report would go green, and the barrier would
still be there.

Findings also name the source file **and line** where the element was written, so
`src/components/Header.astro:12` opens an editor rather than starting a search.

## How much of WCAG a run reaches

WCAG 2.2 has **55 success criteria** at Levels A and AA. This tool has rules for **21** of
them. Every run says so:

```
Of the 55 WCAG 2.2 A and AA success criteria, 34 cannot be checked by any
automated engine and need a person. This run reached a verdict on 6.
--browser would answer 4 more criteria.
```

`--coverage` lists all 55 and what this run reached on each. The HTML report always
includes the table.

Each criterion lands in exactly one of four outcomes, and they are never summed or divided
into a score:

| | |
| --- | --- |
| **evaluated here** | A rule for it reached a pass or a violation on this run |
| **this engine could not evaluate it** | A rule exists and this engine is blind to it — `--browser` may answer it |
| **rules ran and found nothing to check** | The rules applied to nothing on this site |
| **no automated rule exists** | Nothing can check it; a person must |

The last is the majority, and it is the point. A tool that reported "21 of 55" as a
percentage would be presenting a limit of automated testing as though it were a measurement
of your site. The denominator here is the standard, not your markup — which is why it is
worth stating at all, and why it never becomes a grade.

`rules ran and found nothing to check` is kept apart from `evaluated` for the same reason
`inapplicable` is kept apart from `passes`: a page with no images proves nothing about
image alternatives.

### What a person checked

The 34 criteria no rule can reach are the review somebody has to do by hand, and
[`eaa-kit checklist`](review.md) writes it down where a run can read it back:

```bash
eaa-kit checklist --output a11y-review.md
eaa-kit audit --review eaa-review.json --coverage
```

What that adds is reported beside the four counts and never inside them. A review never
overrules the engine, never moves a criterion the run decided, and never counts an entry
nobody has answered — the four outcomes above still describe what this engine reached, and
a recorded result is a claim by a person, which is a different kind of thing.

## Sites that render on a server

A CMS writes no browsable HTML to disk: every page is rendered per request, so there is no
build directory to point at and never was one. `eaa-kit audit` recognises WordPress, TYPO3,
Drupal, Craft, Statamic, Laravel, Symfony, Rails, Django, and Ghost and Shopify themes, and rather than reporting an empty `./dist` it
says what the project is and how to audit it:

```
./dist does not exist. This is a Laravel project.
  It renders every page on a server and writes no HTML to disk, so there is
  no build directory to audit. Start it, then audit what it serves:
    php artisan serve
    eaa-kit audit --url http://localhost:8000
```

It stops there deliberately. For a static builder, `eaa-kit audit` with no arguments will
run the project's own build and even start its preview server; for a CMS it will do
neither. Starting one of these means spawning a stateful, usually container-backed stack
that may touch a database, which is a great deal more than an accessibility audit was asked
to do — and a `package.json` in a WordPress or Laravel project belongs to a theme's asset
build, so `npm run build` would produce stylesheets and no pages.

**Finding the pages.** Crawling from the front page finds only what the navigation links
to, which on a site with a thousand articles is a menu. A sitemap is the site's own list of
its pages, and `/sitemap.xml` is tried automatically — but a CMS rarely puts it there.
WordPress with Yoast serves `/sitemap_index.xml`, and TYPO3 and Craft put it behind a route
of their own:

```bash
eaa-kit audit --url http://localhost:8000 --sitemap /sitemap_index.xml
```

A named sitemap is used instead of the default rather than as well as it, so a wrong path
is a visible mistake rather than a silent fall back to a crawl that covers less. Whatever
the crawl could not reach is [reported with the run](reports.md#completeness) rather than
counted away.

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | No violations at or above `--fail-on` |
| `1` | At least one violation at or above `--fail-on` |
| `2` | The audit could not run or could not finish: missing build directory, no HTML found, a page that could not be audited, or a usage error such as an unknown flag |

A page that could not be audited exits `2` rather than `0`. It is neither clean nor
failing, and reporting a pass for markup nothing read would be worse than reporting a
broken run.

### Pages the run declined to read

A file over **32 MB** is not read, and is reported as unmeasured rather than audited.
Nothing about a build guarantees its `.html` files are pages: a generated catalogue, a
database export that happens to carry the extension, a log redirected into the build
directory. Loading one into memory to hand to jsdom is an out-of-memory crash that takes
the whole run with it — every finding on every page that was fine included — so it is
declined instead and named in the run's completeness block. A crawl applies the same limit
to what a server sends it.

For scale: the largest page in this project's own fixtures is 4 KB, and a heavy
real-world documentation page is under 2 MB. A file over the limit is almost never a page
somebody wrote for a person to read.

## What the browserless engine can and cannot tell you

By default eaa-kit globs the HTML out of your build directory, parses it with jsdom and
runs axe-core against the resulting DOM. No Chromium download, fast enough for CI, and it
never fetches anything or executes your site's JavaScript.

The cost is that jsdom has no layout. Every element reports a 0×0 box and computed style
is limited to the inline cascade, so rules that depend on rendering cannot be decided.
axe-core does not know that and will report some of them as **passing** — `target-size`
(WCAG 2.5.8) passes on any page with a link, because a 0×0 target is measured against
nothing.

eaa-kit never passes those on. Rules the engine cannot decide are reported as
**not evaluated**, with the reason, whatever axe-core said about them:

```
Not evaluated
  This engine reached no verdict on these.
  They are never reported as passing.
  · color-contrast 4 pages, WCAG 1.4.3
      needs rendered foreground and background colours
  · target-size 4 pages, WCAG 2.5.8
      needs element geometry; every box is 0x0 without layout
```

Two further consequences worth knowing:

- **Client-rendered pages are mostly invisible to it.** A page whose content is assembled
  by JavaScript at runtime has little in its built HTML to audit, and the report will show
  a small number of passed rules to match.
- **Content inside iframes is not audited**, since nothing is fetched.

`--browser` closes that gap; see below.

## Browser mode

```bash
pnpm add -D playwright          # optional peer dependency
npx playwright install chromium # the browser binary is separate
eaa-kit audit ./dist --browser
```

Same audit, same report shape, in real Chromium. The difference is what it can decide.
On a page whose only defect is `#cccccc` text on white:

```
# jsdom
  ✓ no violations
    6 passed · 52 not applicable · 5 not evaluated

# --browser
  ✗ color-contrast serious, WCAG 1.4.3
    8 passed · 55 not applicable
```

Nothing is reported as unevaluated in browser mode, because with layout and CSS there is
no reason to. Both engines cover the same rule set, so the two reports compare directly.

Three things it does differently, all deliberate:

1. **The build is served over loopback**, not opened as `file://` URLs. Root-absolute asset
   paths — `/assets/site.css`, which every static site generator emits — do not resolve
   under `file://`. Measured on a page whose stylesheet sets `color: #ccc`: the computed
   colour is the default black over `file://` and the real value over `http://`. Auditing
   contrast against an unstyled page would be worse than not auditing it.
2. **Your JavaScript runs.** Client-rendered content is audited as a visitor sees it, which
   is the other half of what the browserless engine cannot reach.
3. **Content-Security-Policy is bypassed** for the audited page, or a site that sets one
   would refuse the injected axe-core and every page would come back unaudited.

Playwright stays an optional peer dependency: the default path never downloads a browser.
Pages are rendered at 1280×720, which is what `target-size` and anything else
layout-dependent is measured against.

### When the browser will not start

Three things can be missing, they need different fixes, and each says which. All exit 2 —
could not run, as distinct from ran and found something — and none prints a stack trace,
because a step you have not run yet is not a crash:

| What it says | What to do |
| --- | --- |
| `Browser mode needs Playwright` | `npm i -D playwright`, then install the browser |
| `Playwright is installed, but the Chromium it drives is not` | `npx playwright install chromium`. The message names the path it looked at, which is where a misdirected `PLAYWRIGHT_BROWSERS_PATH` shows up |
| `Found playwright, but no chromium launcher on it` | An incomplete or mismatched install: `npm i -D playwright@latest` |

Playwright is looked for in the project being audited before this package's own location,
so `npx eaa-kit audit --browser` finds the Playwright in your project rather than in npx's
cache. `@playwright/test` works as well as `playwright`.

## The four result categories

axe-core returns four outcomes per rule, and eaa-kit keeps them separate everywhere,
including in the JSON document. They are not interchangeable:

| Category | Meaning |
| --- | --- |
| `violations` | The rule matched elements and failed |
| `incomplete` | No verdict: either a human has to decide (`needs-review`) or this engine is blind to it (`engine-limitation`) |
| `passes` | The rule matched elements and was met. **The only category that is evidence of anything** |
| `inapplicable` | The rule found nothing to check. Not a pass, and never evidence of compliance |

A page with no images is not compliant with image-alternative requirements; it simply has
nothing to prove. Adding `passes` and `inapplicable` together would score an empty page
near-perfect, which is why eaa-kit never presents a single "rules checked" number.

Every rule axe-core actually runs lands in exactly one of the four, so nothing silently
disappears from a report.
