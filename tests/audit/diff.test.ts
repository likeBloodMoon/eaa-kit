import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  DiffError,
  diffReports,
  readReport,
  SUPPORTED_REPORT_SCHEMA,
} from '../../src/audit/diff.ts'
import { SCHEMA_VERSION } from '../../src/audit/report/json.ts'

const dirs: string[] = []

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

interface PageSpec {
  path: string
  error?: string
  violations?: Array<{ ruleId: string; impact?: string; html?: string; target?: string[] }>
}

/** A JSON report with only the fields a diff reads. */
function report(pages: PageSpec[], overrides: Record<string, unknown> = {}): unknown {
  return {
    schemaVersion: SCHEMA_VERSION,
    generatedAt: '2026-08-20T18:00:00.000Z',
    target: { source: './dist' },
    completeness: { complete: true, audited: pages.filter((p) => !p.error).length },
    rules: { 'image-alt': { help: 'Images must have alternative text' } },
    pages: pages.map((page) => ({
      path: page.path,
      error: page.error ?? null,
      violations: (page.violations ?? []).map((violation) => ({
        ruleId: violation.ruleId,
        impact: violation.impact ?? 'critical',
        nodes: [
          { html: violation.html ?? '<img src="/a.png">', target: violation.target ?? ['img'] },
        ],
      })),
    })),
    ...overrides,
  }
}

/** Parse through the real reader, so the tests exercise the schema too. */
async function parsed(document: unknown): Promise<Awaited<ReturnType<typeof readReport>>> {
  const dir = await mkdtemp(path.join(tmpdir(), 'eaa-kit-diff-'))
  dirs.push(dir)
  const file = path.join(dir, 'report.json')
  await writeFile(file, JSON.stringify(document))
  return readReport(file)
}

async function compare(base: unknown, head: unknown) {
  return diffReports(await parsed(base), await parsed(head))
}

describe('diffReports', () => {
  it('reports a violation only in the later run as new', async () => {
    const diff = await compare(
      report([{ path: 'index.html' }]),
      report([{ path: 'index.html', violations: [{ ruleId: 'image-alt' }] }]),
    )

    expect(diff.added).toHaveLength(1)
    expect(diff.added[0]).toMatchObject({ ruleId: 'image-alt', page: 'index.html' })
    expect(diff.fixed).toEqual([])
  })

  it('reports a violation gone from a page that was audited again as fixed', async () => {
    const diff = await compare(
      report([{ path: 'index.html', violations: [{ ruleId: 'image-alt' }] }]),
      report([{ path: 'index.html' }]),
    )

    expect(diff.fixed).toHaveLength(1)
    expect(diff.added).toEqual([])
  })

  it('reports a violation present in both as unchanged', async () => {
    const one = report([{ path: 'index.html', violations: [{ ruleId: 'image-alt' }] }])
    const diff = await compare(one, one)

    expect(diff.unchanged).toHaveLength(1)
    expect(diff.added).toEqual([])
    expect(diff.fixed).toEqual([])
  })

  it('refuses to call a violation fixed when the later run never audited its page', async () => {
    // The whole point. A crawl that stopped early would otherwise read as a
    // changelog of work nobody did.
    const diff = await compare(
      report([
        { path: 'index.html', violations: [{ ruleId: 'image-alt' }] },
        { path: 'about.html', violations: [{ ruleId: 'image-alt', html: '<img src="/b.png">' }] },
      ]),
      report([{ path: 'index.html' }]),
    )

    expect(diff.fixed.map((entry) => entry.page)).toEqual(['index.html'])
    expect(diff.unmeasured.map((entry) => entry.page)).toEqual(['about.html'])
  })

  it('does not count a page that errored as evidence that anything was fixed', async () => {
    // The page was reached and then not audited, so it testifies to nothing.
    const diff = await compare(
      report([{ path: 'index.html', violations: [{ ruleId: 'image-alt' }] }]),
      report([{ path: 'index.html', error: 'axe-core timed out' }]),
    )

    expect(diff.fixed).toEqual([])
    expect(diff.unmeasured).toHaveLength(1)
  })

  it('treats changed markup as a different violation rather than the same one', async () => {
    // The conservative reading: it avoids quietly calling something fixed
    // because its surroundings moved.
    const diff = await compare(
      report([
        { path: 'index.html', violations: [{ ruleId: 'image-alt', html: '<img src="/a.png">' }] },
      ]),
      report([
        { path: 'index.html', violations: [{ ruleId: 'image-alt', html: '<img src="/b.png">' }] },
      ]),
    )

    expect(diff.added).toHaveLength(1)
    expect(diff.fixed).toHaveLength(1)
    expect(diff.unchanged).toEqual([])
  })

  it('tells the same violation on two pages apart', async () => {
    const diff = await compare(
      report([{ path: 'index.html', violations: [{ ruleId: 'image-alt' }] }]),
      report([
        { path: 'index.html', violations: [{ ruleId: 'image-alt' }] },
        { path: 'about.html', violations: [{ ruleId: 'image-alt' }] },
      ]),
    )

    expect(diff.added.map((entry) => entry.page)).toEqual(['about.html'])
    expect(diff.unchanged.map((entry) => entry.page)).toEqual(['index.html'])
  })

  it('gives a document-level violation an identity even with no element', async () => {
    // A rule can fail with nothing attached. Getting this wrong would make such
    // failures invisible to a diff while still visible to the baseline.
    const withNoNodes = {
      schemaVersion: SCHEMA_VERSION,
      generatedAt: '2026-08-20T18:00:00.000Z',
      pages: [{ path: 'index.html', violations: [{ ruleId: 'html-has-lang', nodes: [] }] }],
    }

    const diff = await compare(withNoNodes, report([{ path: 'index.html' }]))

    expect(diff.fixed).toHaveLength(1)
    expect(diff.fixed[0]?.selector).toBe('')
  })

  it('carries what each run measured, so a reader can weigh the comparison', async () => {
    const diff = await compare(
      report([{ path: 'index.html' }]),
      report([{ path: 'index.html' }], { completeness: { complete: false, audited: 1 } }),
    )

    expect(diff.base.complete).toBe(true)
    expect(diff.head.complete).toBe(false)
  })

  it('says coverage is unknown for a report written before completeness existed', async () => {
    // Absent is not the same as complete.
    const diff = await compare(
      report([{ path: 'index.html' }], { completeness: undefined }),
      report([{ path: 'index.html' }]),
    )

    expect(diff.base.complete).toBeUndefined()
  })

  it('refuses to call a violation fixed on a page the later run reused from its cache', async () => {
    const head = report([{ path: 'index.html' }]) as { pages: Array<Record<string, unknown>> }
    // biome-ignore lint/style/noNonNullAssertion: the report above has one page
    head.pages[0]!.reusedFrom = '2026-08-19'

    const diff = await compare(
      report([{ path: 'index.html', violations: [{ ruleId: 'image-alt' }] }]),
      head,
    )

    expect(diff.fixed).toEqual([])
    expect(diff.unmeasured.map((entry) => entry.ruleId)).toEqual(['image-alt'])
  })

  it('counts an element listed twice on one page once', async () => {
    const twice = { ruleId: 'image-alt' }
    const diff = await compare(
      report([{ path: 'index.html' }]),
      report([{ path: 'index.html', violations: [twice, twice] }]),
    )

    expect(diff.added).toHaveLength(1)
  })

  it('lists the worst first, then by page, rule and selector', async () => {
    const diff = await compare(
      report([{ path: 'index.html' }, { path: 'about.html' }]),
      report([
        {
          path: 'index.html',
          violations: [
            { ruleId: 'region', impact: 'moderate', html: '<div>', target: ['div'] },
            { ruleId: 'image-alt', impact: 'critical', html: '<img b>', target: ['img.b'] },
            { ruleId: 'image-alt', impact: 'critical', html: '<img a>', target: ['img.a'] },
          ],
        },
        { path: 'about.html', violations: [{ ruleId: 'image-alt', impact: 'critical' }] },
      ]),
    )

    expect(diff.added.map((entry) => `${entry.impact} ${entry.page} ${entry.selector}`)).toEqual([
      'critical about.html img',
      'critical index.html img.a',
      'critical index.html img.b',
      'moderate index.html div',
    ])
  })

  it('reads an impact it does not recognise as none rather than refusing the report', async () => {
    const diff = await compare(
      report([{ path: 'index.html' }]),
      report([
        { path: 'index.html', violations: [{ ruleId: 'image-alt', impact: 'apocalyptic' }] },
      ]),
    )

    expect(diff.added[0]?.impact).toBeNull()
  })

  it('falls back to the rule id when the report has no help text for it', async () => {
    const diff = await compare(
      report([{ path: 'index.html' }]),
      report([{ path: 'index.html', violations: [{ ruleId: 'region' }] }]),
    )

    expect(diff.added[0]?.help).toBe('region')
  })
})

describe('readReport', () => {
  it('refuses a schema version it was not written against', async () => {
    await expect(
      parsed(report([{ path: 'index.html' }], { schemaVersion: SCHEMA_VERSION + 1 })),
    ).rejects.toThrow(DiffError)
  })

  it('refuses a file that is not a report', async () => {
    await expect(parsed({ hello: 'world' })).rejects.toThrow(DiffError)
  })

  it('reads a report with only the fields it requires, filling in the rest', async () => {
    const minimal = await parsed({ schemaVersion: SCHEMA_VERSION, generatedAt: '2026-08-20' })

    expect(minimal.pages).toEqual([])
    expect(minimal.rules).toEqual({})
    expect(minimal.target.source).toBe('')
  })

  it('names the file and the problem when it is not JSON', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'eaa-kit-diff-'))
    dirs.push(dir)
    await writeFile(path.join(dir, 'broken.json'), '{ "schemaVersion": ')

    await expect(readReport('broken.json', dir)).rejects.toThrow(/broken\.json is not valid JSON/)
  })

  it('says where in the file the shape went wrong', async () => {
    await expect(
      parsed(report([{ path: 'index.html' }], { pages: [{ path: 42 }] })),
    ).rejects.toThrow(/at pages\.0\.path/)
  })

  it('names a file that is not there rather than throwing a system error', async () => {
    await expect(readReport('./nowhere.json')).rejects.toThrow(/Report not found/)
  })
})

describe('the schema version it reads', () => {
  it('is the version the report writer emits', () => {
    // A third copy of this number, after json.ts and the statement reader.
    // Nothing forced them to agree, so a bump to SCHEMA_VERSION would have left
    // diff quietly refusing every report the tool now writes.
    expect(SUPPORTED_REPORT_SCHEMA).toBe(SCHEMA_VERSION)
  })
})
