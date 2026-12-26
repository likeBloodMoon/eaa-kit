# The statement command

Generates an accessibility statement — a Barrierefreiheitserklärung, a déclaration
d'accessibilité, whatever the country you name calls it — from a config file and,
optionally, from an audit report. Markdown or HTML, in that country's language or in
English, naming its statute and supervisory body.

```bash
eaa-kit statement                                   # to stdout
eaa-kit statement --output src/content/a11y.md      # to a file
eaa-kit statement --lang en --country DE            # override both
eaa-kit statement --output public/a11y.html         # a standalone HTML page
eaa-kit statement --audit a11y.json                 # list what the audit found
eaa-kit statement --review eaa-review.json          # say what a person checked
```

| Flag | Default | Meaning |
| --- | --- | --- |
| `--config <path>` | searched for | Path to the config file |
| `--lang <locale>` | from `site.locale` | `cs`, `da`, `de`, `en`, `es`, `fi`, `fr`, `it`, `nl`, `pl`, `pt` or `sv` — see the table below for which countries have which |
| `--country <code>` | from `enforcement.country` | `AT`, `BE`, `CH`, `CZ`, `DE`, `DK`, `ES`, `FI`, `FR`, `IE`, `IT`, `NL`, `PL`, `PT` or `SE` — `eaa-kit countries` lists them |
| `--audit <path>` | — | A report from `eaa-kit audit --format json`; its violations are listed as non-accessible content |
| `--review <path>` | — | A [review record](review.md); the statement says how many criteria a person checked, and refuses a false claim of conformance |
| `--format <format>` | from `--output` | `markdown` or `html` |
| `--output <path>` | stdout | Write to a file; parent directories are created |
| `--date <yyyy-mm-dd>` | today | Generate as of that day. It decides which supervisor is named where the law has scheduled a change, such as Sweden's on 1 January 2027 |

Exit codes are `0` when the statement was produced and `2` when it could not be: no
config, an invalid one, a country whose template does not exist yet, or an audit report
that could not be read.

Every statement carries the five sections the EU model requires: conformance status,
non-accessible content with a reason for each barrier, how to send feedback, the
enforcement procedure, and when the statement was prepared.

## Writing the config

```bash
eaa-kit init
```

Asks for the few things it cannot work out: who is answerable for the site, where
feedback goes, and whose law applies. It takes the site name, URL and language from what
the project and its built site already state, and writes an `eaa.config.json` the loader
accepts. It refuses to overwrite a config that is already there without `--force`, and
`--yes` takes every default without asking.

Then it offers the other two things a project needs:

- **A baseline**, when a built site is already there. `init` never runs a build to get
  one. The config's `audit` block points at the baseline, so `eaa-kit audit` reads it
  without being told.
- **A CI pipeline**, when the project is in a git repository: a GitHub Actions workflow
  at `.github/workflows/accessibility.yml`, a [GitLab CI job](integrations.md#gitlab-ci)
  or a [Bitbucket Pipelines step](integrations.md#bitbucket-pipelines), whichever host the
  repository's remote is on. `--ci github|gitlab|bitbucket` picks one by hand. It is
  written for the project: the package manager from the lockfile, the `build` script, the
  build directory, the baseline, and eaa-kit pinned to the release that wrote it. It runs
  from the project's directory when that is below the repository root.

An existing pipeline file is never overwritten. GitLab's job goes in a file of its own to
include when `.gitlab-ci.yml` is already there, and Bitbucket, which cannot include
files, gets nothing written and a pointer to the step to copy. `--no-baseline` and
`--no-ci` keep `init` from offering either one.

What it writes is `partially-compliant`, never `compliant`. The file is written before any
audit has run, and a statement claiming full conformance for a site nobody has assessed is
worse than no statement at all.


## Markdown or HTML

`--format` decides what is produced and `--output` where it goes. With no `--format`, an
`--output` path ending in `.html` or `.htm` produces HTML and anything else produces
Markdown, so `--output public/a11y.html` needs no second flag.

The HTML is one self-contained page: a `<title>`, `lang` on the root element, `<main>`,
real headings and lists, and a small `<style>` block that follows the reader's light or
dark preference. It has no external assets and no scripts, which is what makes it
publishable by copying one file. The markup inside `<main>` carries no classes, so pasting
that part into your own layout and dropping the `<style>` block works too. The page is
audited by the test suite with eaa-kit's own engine, on the principle that a statement
generator emitting an inaccessible statement has failed at the one job it has.

## The config file

`eaa.config.ts`, `.mts`, `.js`, `.mjs` or `.json`, found by walking up from the working
directory. TypeScript configs are read directly — Node strips the types, so there is no
build step and no loader dependency.

The same file can carry an [`audit` block](audit.md#defaults-from-eaaconfig) of defaults
for `eaa-kit audit`. Nothing in it reaches the statement, and nothing here reaches an
audit; they share a file, not a meaning.

```ts
import { defineConfig } from 'eaa-kit'

export default defineConfig({
  site: {
    name: 'Musterbetrieb',
    url: 'https://example.at',
    locale: 'de-AT',              // decides the statement language unless --lang is given
  },
  provider: {
    legalName: 'Musterbetrieb GmbH',
    email: 'office@example.at',   // required: the feedback address the EAA obliges you to offer
    phone: '+43 1 2345678',       // optional
    address: 'Hauptstraße 1, 1010 Wien',  // optional
    feedbackUrl: 'https://example.at/kontakt',  // optional: a contact or feedback form
  },
  compliance: {
    status: 'partially-compliant',        // 'compliant' | 'partially-compliant' | 'non-compliant'
    standard: 'EN 301 549 V3.2.1 (WCAG 2.2 AA)',   // optional, this is the default
    assessedOn: '2026-08-21',             // ISO date, validated
    assessmentMethod: 'self-assessment',  // or 'external-audit'
    auditReason: 'fix-planned',           // reason given to barriers from --audit
    knownIssues: [
      {
        description: 'Die eingebettete Karte hat keinen Titel.',
        successCriteria: ['4.1.2'],       // WCAG
        en301549: ['9.4.1.2'],            // EN 301 549 clauses
        reason: 'fix-planned',            // or 'disproportionate-burden' | 'out-of-scope'
        remedyBy: '2026-12-31',
      },
      'Ältere PDF-Dokumente sind nicht barrierefrei.',   // shorthand for { description }
    ],
  },
  enforcement: {
    country: 'AT',   // any code eaa-kit countries lists
  },
})
```

A complete example config is at [examples/eaa.config.json](../examples/eaa.config.json), and
the statements it produces are at [examples/statement.de.md](../examples/statement.de.md),
[examples/statement.en.md](../examples/statement.en.md) and
[examples/statement.de.html](../examples/statement.de.html).

## What it produces

```markdown
# Erklärung zur Barrierefreiheit

Musterbetrieb GmbH ist bemüht, die Website Musterbetrieb im Einklang mit dem
österreichischen Barrierefreiheitsgesetz (BaFG) barrierefrei zugänglich zu machen. Das
BaFG setzt die Richtlinie (EU) 2019/882 (European Accessibility Act) in österreichisches
Recht um.

…

## Nicht barrierefreie Inhalte

- Die eingebettete Karte hat keinen Titel.
  Betroffene Anforderung: WCAG 4.1.2, EN 301 549 9.4.1.2
  Grund: die Barriere ist bekannt und wird behoben.
  Geplante Behebung bis: 31. Dezember 2026
- Ältere PDF-Dokumente sind nicht barrierefrei.

## Beschwerdeverfahren

Wenn Sie mit unserer Antwort nicht zufrieden sind, können Sie sich an das
Sozialministeriumservice wenden. …
```

The `AT` template names the Barrierefreiheitsgesetz and the Sozialministeriumservice; the
`DE` template names the Barrierefreiheitsstärkungsgesetz and the Marktüberwachungsstelle
der Länder (MLBF). Both statutes transpose Directive (EU) 2019/882.

## The countries, and what each template names

Each country's statement is a document under its own law, written in the language that law
is administered in, plus English. It is not a translation of another country's: `--lang fr`
is the French statement, and there is no French rendering of the Austrian one.

| Country | Languages | Statute | Enforcement named |
| --- | --- | --- | --- |
| `AT` | `de`, `en` | Barrierefreiheitsgesetz (BaFG) | Sozialministeriumservice |
| `DE` | `de`, `en` | Barrierefreiheitsstärkungsgesetz (BFSG) | Marktüberwachungsstelle der Länder (MLBF) |
| `CH` | `de`, `en` | Behindertengleichstellungsgesetz (BehiG) — [not an EAA transposition](#switzerland-is-not-the-eu) | the courts; there is no supervisory body |
| `ES` | `es`, `en` | [Ley 11/2023, de 8 de mayo](https://www.boe.es/buscar/act.php?id=BOE-A-2023-11022) | the surveillance authority your autonomous community designates |
| `FR` | `fr`, `en` | Code de la consommation, [art. L. 412-13](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000047284913), and art. 47 of loi n° 2005-102 | the DGCCRF through [SignalConso](https://signal.conso.gouv.fr), the Défenseur des droits, and [Arcom](https://www.arcom.fr) for art. 47 |
| `IT` | `it`, `en` | D.lgs. 27 maggio 2022, n. 82, amending the legge Stanca (l. 4/2004) | [AgID](https://www.agid.gov.it) |
| `NL` | `nl`, `en` | Implementatiewet toegankelijkheidsvoorschriften producten en diensten | [ACM](https://www.acm.nl) for e-commerce and telecom, AFM for banking, RDI for products |
| `BE` | `fr`, `nl`, `de`, `en` | Code de droit économique / Wetboek van economisch recht, as amended by the law of 5 November 2023 | [SPF Économie / FOD Economie](https://economie.fgov.be), Economic Inspection, and says supervision is split |
| `IE` | `en` | European Union (Accessibility Requirements of Products and Services) Regulations 2023 (S.I. No. 636 of 2023) | [CCPC](https://www.ccpc.ie); ComReg and the Central Bank for their sectors |
| `PL` | `pl`, `en` | Ustawa z dnia 26 kwietnia 2024 r. (Dz.U. 2024 poz. 731) | [Prezes Zarządu PFRON](https://www.pfron.org.pl), who passes e-commerce reports to the minister for digital affairs |
| `PT` | `pt`, `en` | Decreto-Lei n.º 82/2022, de 6 de dezembro | [ANACOM](https://www.anacom.pt) for e-commerce, and says supervision is split |
| `CZ` | `cs`, `en` | Zákon č. 424/2023 Sb., o požadavcích na přístupnost některých výrobků a služeb | [Česká obchodní inspekce](https://coi.gov.cz) (ČOI) for e-commerce, and says supervision is split |
| `DK` | `da`, `en` | Lov nr. 801 af 7. juni 2022 om tilgængelighedskrav for produkter og tjenester | [Sikkerhedsstyrelsen](https://www.sik.dk) for e-commerce, and says supervision is split |
| `FI` | `fi`, `en` | Laki digitaalisten palvelujen tarjoamisesta (306/2019), as amended for the Directive | [Traficom](https://www.traficom.fi) |
| `SE` | `sv`, `en` | Lag (2023:254) om vissa produkters och tjänsters tillgänglighet | [Post- och telestyrelsen](https://pts.se) (PTS) until 31 December 2026; [Digitaliseringsmyndigheten](https://www.digitaliseringsmyndigheten.se) from 1 January 2027 |

`eaa-kit countries` prints the same list in the terminal, and `--json` prints it for
anything that wants to build on it.

**A supervisor that changes on a date.** Sweden merges Post- och telestyrelsen and Digg into
Digitaliseringsmyndigheten on 1 January 2027, and from that day the new body supervises
the Act (förordning 2026:1769, 21 §). A Swedish statement generated before that day names
PTS, and one generated on or after it names Digitaliseringsmyndigheten, whichever version
of eaa-kit is installed. Regenerate a Swedish statement after New Year, or generate it now
with `--date 2027-01-01` if it goes live then. The new agency's web
address is in the statement from 0.13.0; a statement made with an earlier version names the
agency without it.

**How the newer countries were checked.** The eight countries added in 0.8.0 and 0.9.0
(Belgium, Czechia, Denmark, Finland, Ireland, Poland, Portugal and Sweden) were written from
regulators' own pages, government portals and law firms, and then checked against the
official text of each law on 25 September 2026. That check corrected three of them
(Czechia, Denmark and Portugal). [docs/citations.md](citations.md) records which official
text and which version each claim was checked against. The other seven (Austria, France,
Germany, Italy, the Netherlands, Spain and Switzerland) were checked on 23 December 2026,
which corrected all but the Swiss one; the French one named the wrong law. **Regenerate any
of those six made before 0.13.0.** The templates of the eight still cite less than the older
ones: no article numbers and no fine amounts. If you find something wrong,
[open an issue](https://github.com/likeBloodMoon/eaa-kit/issues).
Finland has no Swedish rendering yet, although Swedish is an official language there: a
Finnish statement in Swedish is a document of its own, and it waits for a source text.

Asking for a language a country does not have is an error naming the ones it does, rather
than a fall back to another language: a legal document silently published in a language
your readers may not have is worse than a run that stops.

### Three regimes ask for more than this document

Where a country's own regime prescribes a declaration with a form of its own, the template
says so rather than letting a generated file look like it discharges the obligation.

- **France.** An online public service, or a company whose average French turnover over the
  last three closed financial years exceeds €250 million, falls under art. 47 of loi
  n° 2005-102: the declaration must follow the RGAA model, rest on an RGAA audit, and come
  with a multi-year accessibility plan. Arcom supervises this, with fines of up to €50,000
  per non-compliant service and €25,000 for the documentary failings.
- **Italy.** Private providers with average turnover above €500 million over the last three
  years file a *dichiarazione di accessibilità* on AgID's own model, by 23 September each
  year, for services that d.lgs. 82/2022 does not cover. Since 28 June 2025 they no longer
  file one for the services it does cover, such as e-commerce.
- **Spain.** Public-sector websites and apps are governed by Real Decreto 1112/2018, whose
  accessibility statement has content of its own.

In each case the generated statement is the document you publish beside the service, not
the one you file.

## Switzerland is not the EU

`CH` is a different document, not a translation of the other two, because Swiss law is
genuinely different and a statement that pretended otherwise would be stating something
false about it.

- **The BehiG is not an EAA transposition.** The Behindertengleichstellungsgesetz
  (SR 151.3) predates Directive (EU) 2019/882 and does not implement it. The Swiss
  template says so, and adds that a provider selling products or services into the EU may
  fall under the EAA regardless — which is presumably why a Swiss user is running a tool
  called eaa-kit in the first place.
- **There is no supervisory body to complain to.** Austria has the Sozialministeriumservice
  and Germany the MLBF; Switzerland has no market surveillance authority for the websites
  of private providers. Rather than invent one, the `CH` enforcement section names the
  remedies that do exist — a court action under Article 8 BehiG, an action brought by a
  disability organisation under Article 9 — and points at the EBGB for general information.
- **The technical standard is eCH-0059**, which the federal government made a binding ICT
  requirement in 2021 and which requires WCAG 2.1 AA. `compliance.standard` still defaults
  to EN 301 549 for every country, because what you assessed against is a fact about your
  assessment rather than about your address — a Swiss provider selling into the EU may
  well mean EN 301 549. Set it explicitly if you mean the Swiss standard:

  ```ts
  compliance: {
    standard: 'eCH-0059 V3.0 (WCAG 2.1 AA)',
  }
  ```

One thing the template deliberately leaves out: today the BehiG forbids private providers
to discriminate (Article 6) but does not require them to make a website accessible. A
revision that would ask them for reasonable accommodation was before Parliament when this
was checked in December 2026. Whether you are obliged to publish a statement at all is a question for you and
your lawyer, and it is not something a generated document should assert on your behalf —
so it says nothing about it, and neither does this README.

## Barriers from an audit run

```bash
eaa-kit audit ./dist --format json --output a11y.json
eaa-kit statement --audit a11y.json --output src/content/a11y.md
```

Each rule the audit found failing becomes one entry under non-accessible content, folded
across every page it failed on, and the entries the config describes stay first:

```markdown
- Ältere PDF-Dokumente sind nicht barrierefrei.
- Images must have alternative text
  Betroffene Anforderung: WCAG 1.1.1, EN 301 549 9.1.1.1
  Betroffene Seiten: index.html
  Grund: die Barriere ist bekannt und wird behoben.
  Automatisiert erkannt (axe-core, Regel image-alt); bitte in eigenen Worten beschreiben.
```

**Those descriptions are axe-core's, and axe-core speaks English.** Generating German
legal prose out of an English rule description behind your back would be worse than
showing you where it came from, so each entry says so and asks to be rewritten — in the
statement's language, in your own words, about your own site. The wording is in the
document rather than only in a warning on stderr, because the person who publishes the
statement is not always the person who ran the command.

Four more things this does deliberately:

- **Only violations become barriers.** A rule that needs manual review has not been found
  inaccessible, and a rule this engine could not evaluate has not been found anything at
  all. Both are reported as counts in the "preparation" section instead, so a reader can
  see how much the automated run left open rather than mistaking the list for the whole
  picture.
- **The reason is a setting, not a guess.** An audit report carries no reason for a
  barrier existing, so every derived entry gets `compliance.auditReason`, which defaults
  to `fix-planned`. Disproportionate burden and out-of-scope are claims only you can make.
- **Affected pages are listed, up to five**, and counted after that, so a site-wide
  barrier does not turn the statement into a sitemap.
- **Barriers are ordered worst first**, with an unclassified impact leading, on the same
  reasoning as `--fail-on`: not knowing how bad a barrier is is not evidence that it is
  mild.

The statement never repeats the audit's verdict on your behalf either: `--audit` does not
touch `compliance.status`. Declaring the site partially or fully conformant stays a
decision you make in the config.

## The claim is checked against the evidence

The README has always said that a statement claiming full conformance for a site that is not
conformant is worse than no statement at all. Now the tool acts on it. Give it evidence and
the claim in your config is checked against it before anything is written:

```bash
eaa-kit statement --audit report.json                     # against what the audit found
eaa-kit statement --audit report.json --review eaa-review.json
```

**Two claims are refused outright**, with exit 2 and no file written:

| | |
| --- | --- |
| `status: "compliant"` while the audit report lists barriers | Fix them and audit again, or say `partially-compliant` |
| `status: "compliant"` while the [review record](review.md) has criteria recorded as `not-met` | Somebody checked those and wrote down that the site does not meet them |

Refused rather than warned about, because this is the one output of this tool that gets
published under your name: the failure mode is not a wrong number in a terminal but a false
statement on a website. `partially-compliant` is the ordinary answer for most sites, and the
one that carries the obligation to list what is missing — which the statement then does, from
the same report.

**Four things are warnings**, printed to stderr with the document still written: an
`assessedOn` in the future, an `assessedOn` more than a year old, an audit that ran *after*
the date the statement gives as its assessment, and a report more than a year old. A date
being old is not a false claim — it is a document nobody has revisited, and only you know
whether the site has moved since.

Nothing is checked without evidence. `eaa-kit statement` on its own behaves exactly as it
always did: the tool cannot audit what it was not shown, and refusing there would be an
accusation rather than a finding.

## What a person checked

`--review` also puts one fact into the document, in the "preparation" section beside what
the automated run covered:

```
4 of the 55 success criteria in WCAG 2.2 at Levels A and AA were checked manually.
The most recent of those manual checks was recorded on 4 April 2026.
```

It is there because the sentences beside it describe a run that cannot reach 34 of those 55
criteria. A reader with no way to tell a criterion nobody checked from one no machine could
check is being told less than the truth, and that gap is the whole reason the review record
exists.

**What it never says is what the review concluded.** A recorded result is a claim by a
person, and the place for a claim in this document is the barrier list, which you write in
your own words. Turning a `not-met` entry into a conformance sentence would be this tool
putting a legal position in your mouth — so a record of `met` entries and a record of
`not-met` entries produce the same sentence, and a test asserts it. What `not-met` does do
is refuse a claim of full conformance, above.

Two more refusals, both from the same principle: a record nobody has answered yet produces
no sentence at all, because generating a worksheet is not doing the review; and a record
whose entries carry no dates gives the count without the date, because an undated entry
cannot be shown to have happened at any particular time.

The sentence is written into all fourteen templates in the language each is written in.

## Read it before you publish it

**The generated statement is a draft, not legal advice, and it says so in its own last
paragraph.** It states what you told it: the status you declared and the barriers you
listed. eaa-kit cannot check whether those claims are true, and a statement claiming full
conformance for a site that is not conformant is worse than no statement at all.

That applies twice over to barriers taken from `--audit`: they arrive as English rule
descriptions with a line asking you to rewrite them, and publishing them as they stand
means publishing a German legal document containing English tool output — and a to-do
note addressed to yourself.
