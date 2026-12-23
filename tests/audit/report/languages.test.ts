import { fileURLToPath } from 'node:url'
import { beforeAll, describe, expect, it } from 'vitest'
import { collectPages } from '../../../src/audit/collect.ts'
import { MANUAL_CHECKS } from '../../../src/audit/manual.ts'
import { overlaidRules, remediatedRules, remediationFor } from '../../../src/audit/remediation.ts'
import { buildHtmlReport } from '../../../src/audit/report/html.ts'
import {
  loadMessages,
  REPORT_LANGUAGES,
  type ReportMessages,
  reportLanguage,
} from '../../../src/audit/report/messages/index.ts'
import { ENGINE_BLIND_RULES } from '../../../src/audit/result.ts'
import { reviewSentence } from '../../../src/audit/review.ts'
import { type PageAudit, runJsdomAudit } from '../../../src/audit/runners/jsdom.ts'

const SITE = fileURLToPath(new URL('../../fixtures/site', import.meta.url))
const NOW = new Date('2026-08-20T18:00:00.000Z')
const TRANSLATED = REPORT_LANGUAGES.filter((language) => language !== 'en')

let audits: PageAudit[]
const catalogues = new Map<string, ReportMessages>()

beforeAll(async () => {
  audits = await runJsdomAudit(await collectPages(SITE))
  for (const language of REPORT_LANGUAGES) {
    catalogues.set(language, await loadMessages(language))
  }
}, 60_000)

function messages(language: string): ReportMessages {
  const found = catalogues.get(language)
  if (found === undefined) throw new Error(`no catalogue for ${language}`)
  return found
}

function build(language: string): string {
  return buildHtmlReport(audits, {
    directory: './dist',
    failOn: 'serious',
    now: NOW,
    messages: messages(language),
  })
}

/** Every string a catalogue can produce, by where it is, with functions called. */
function strings(value: unknown, at = '', numbers = 2): Map<string, string> {
  const out = new Map<string, string>()
  if (typeof value === 'string') return out.set(at, value)
  if (typeof value === 'function') {
    // Marked by position, so a dropped or doubled argument shows.
    const args = Array.from({ length: value.length }, (_, i) => numbers + i * 100)
    return out.set(at, String(value(...args)))
  }
  if (typeof value === 'object' && value !== null) {
    for (const [key, item] of Object.entries(value)) {
      for (const [path, text] of strings(item, `${at}.${key}`, numbers)) out.set(path, text)
    }
  }
  return out
}

/** Tags in a text, sorted: a translation may reorder them and not lose one. */
const tags = (text: string) => (text.match(/<\/?(?:strong|code|em)>/g) ?? []).sort()
/** What has to be copied exactly: code, attribute values, ratios and flags. */
const literals = (text: string) =>
  (
    text.match(
      /<\/?[a-zA-Z][^>]*>|aria-[a-z]+|--[a-z-]+|tabindex="-1"|alt=""|\d+×\d+|[a-z]+-scal\w+(?:=no)?|src\/[\w./]+|app\/[\w./]+|pages\/[\w./]+|nuxt\.config\.ts|!important/g,
    ) ?? []
  ).sort()
/** 4.5:1 is written 4,5:1 in all five. */
const ratios = (text: string) =>
  (text.match(/\d+(?:[.,]\d+)?:1/g) ?? []).map((ratio) => ratio.replace(',', '.')).sort()

describe('choosing a language', () => {
  it('takes the language out of a tag', () => {
    expect(reportLanguage('de-AT')).toBe('de')
    expect(reportLanguage('FR')).toBe('fr')
    expect(reportLanguage('nl_BE')).toBe('nl')
  })

  it('does not guess at one it has not got', () => {
    expect(reportLanguage('pl')).toBeUndefined()
    expect(reportLanguage('')).toBeUndefined()
    // Not German: a prefix match would have made it so.
    expect(reportLanguage('den')).toBeUndefined()
  })
})

describe.each(TRANSLATED)('the report in %s', (language) => {
  it('says it is in that language', () => {
    expect(build(language)).toContain(`<html lang="${language}">`)
  })

  it('has every rule, fix, manual check and reason the English one has', () => {
    const t = messages(language)
    expect(Object.keys(t.rules).sort()).toEqual(remediatedRules())
    expect(Object.keys(t.manual).sort()).toEqual(Object.keys(MANUAL_CHECKS).sort())
    expect(Object.keys(t.reasons).sort()).toEqual(Object.keys(ENGINE_BLIND_RULES).sort())
    const overlays = Object.entries(t.frameworkFixes).map(([name, rules]) => [
      name,
      Object.keys(rules).sort(),
    ])
    expect(Object.fromEntries(overlays)).toEqual(overlaidRules())
  })

  it.each([1, 2])('uses every value the English sentence uses, counting %i', (count) => {
    const english = strings(messages('en'), '', count)
    const translated = strings(messages(language), '', count)
    for (const [at, text] of english) {
      const other = translated.get(at)
      expect(other, at).toBeDefined()
      expect(other, at).not.toBe('')
      expect(tags(other ?? ''), at).toEqual(tags(text))
      const numbers = (value: string) => [...new Set(value.match(/\d{3}/g) ?? [])].sort()
      expect(numbers(other ?? ''), at).toEqual(numbers(text))
      expect(other, at).not.toMatch(/undefined|\[object|NaN/)
    }
  })

  it('keeps code, sizes and ratios in the advice as they are', () => {
    const t = messages(language)
    for (const rule of remediatedRules()) {
      const english = remediationFor(rule)
      expect(literals(t.rules[rule]?.fix ?? ''), rule).toEqual(literals(english?.fix ?? ''))
      expect(ratios(t.rules[rule]?.fix ?? ''), rule).toEqual(ratios(english?.fix ?? ''))
    }
    for (const [framework, rules] of Object.entries(overlaidRules())) {
      for (const rule of rules) {
        const fix = t.frameworkFixes[framework]?.[rule] ?? ''
        const english = remediationFor(rule, framework)?.fix ?? ''
        expect(literals(fix), `${framework} ${rule}`).toEqual(literals(english))
      }
    }
    for (const [rule, { check }] of Object.entries(MANUAL_CHECKS)) {
      expect(literals(t.manual[rule] ?? ''), rule).toEqual(literals(check))
      expect(ratios(t.manual[rule] ?? ''), rule).toEqual(ratios(check))
    }
  })

  it('replaces the stand-in text of every suggested line', () => {
    const t = messages(language)
    for (const rule of remediatedRules()) {
      const example = remediationFor(rule)?.example?.('<i class="x"></i>')
      const standIn = Object.keys(t.placeholders).find((text) => example?.includes(text))
      // Only the ones carrying a sentence have anything to translate.
      if (example !== undefined && /[A-Z]\w+ this /.test(example)) {
        expect(standIn, rule).toBeDefined()
      }
    }
  })

  it('suggests its own language where a page names none', () => {
    expect(build(language)).toContain(`&lt;html lang="${language}"&gt;`)
  })

  it('counts the same and marks what is left in English', () => {
    const [english, translated] = [build('en'), build(language)]
    const figures = (html: string) =>
      [...html.matchAll(/<span class="figure">(\d+)/g)].map((match) => match[1])
    expect(figures(translated)).toEqual(figures(english))
    expect(translated.match(/class="issue"/g)).toEqual(english.match(/class="issue"/g))

    const own = translated
      .replace(/<style>[\s\S]*?<\/style>/, '')
      .replace(/<span lang="en">[\s\S]*?<\/span>/g, '')
      .replace(/<(pre|code)\b[\s\S]*?<\/\1>/g, '')
      .replace(/<[^>]*>/g, ' ')
    for (const word of ['violation', 'Found on', 'What to', 'screen reader', 'This run', ' the ']) {
      expect(own, word).not.toContain(word)
    }
  })
})

describe('the report in English', () => {
  it('words a recorded review as the console report does', () => {
    const { review: t } = messages('en')
    const cases = [
      { result: 'met', reviewedBy: 'Ana', reviewedOn: '2026-01-02', counts: true },
      { result: 'not-met', counts: false, ignored: 'undated' },
      { result: 'met', reviewedOn: '2020-01-02', counts: false, ignored: 'stale' },
    ] as const
    for (const review of cases) {
      const by = 'reviewedBy' in review ? review.reviewedBy : undefined
      const on = 'reviewedOn' in review ? review.reviewedOn : t.noDate
      const because = 'ignored' in review ? t.because(t.ignored[review.ignored]) : ''
      expect(`${t.checked(by, on, review.result)}${because}`).toBe(reviewSentence(review))
    }
  })

  it('marks nothing as English inside an English page', () => {
    expect(build('en')).not.toContain('<span lang="en">')
  })
})
