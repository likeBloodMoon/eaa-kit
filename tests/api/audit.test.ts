import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type AuditMessage, audit } from '../../src/index.ts'

/**
 * The library API: the audit command as a function, for tools like euready that
 * build on eaa-kit and used to spawn the CLI and parse its stdout.
 */

const SITE = fileURLToPath(new URL('../fixtures/site', import.meta.url))

let project: string
let writes: { stdout: ReturnType<typeof vi.spyOn>; stderr: ReturnType<typeof vi.spyOn> }

beforeEach(async () => {
  project = await mkdtemp(path.join(tmpdir(), 'eaa-kit-api-'))
  writes = {
    stdout: vi.spyOn(process.stdout, 'write'),
    stderr: vi.spyOn(process.stderr, 'write'),
  }
})

afterEach(async () => {
  writes.stdout.mockRestore()
  writes.stderr.mockRestore()
  await rm(project, { recursive: true, force: true })
})

/** A project holding a copy of one fixture page as its build output. */
async function builtProject(html: string): Promise<string> {
  await writeFile(path.join(project, 'package.json'), '{"name":"site","private":true}', 'utf8')
  await mkdir(path.join(project, 'dist'), { recursive: true })
  await writeFile(path.join(project, 'dist', 'index.html'), html, 'utf8')
  return project
}

const CLEAN = `<!doctype html><html lang="en"><head><title>Home</title></head>
<body><main><h1>Home</h1><p>Hello.</p></main></body></html>`

describe('audit()', () => {
  it('returns the JSON report and a failing outcome, and prints nothing', async () => {
    const result = await audit({ directory: SITE, cwd: project, cache: false, concurrency: 1 })

    expect(result.outcome).toBe('fail')
    expect(result.exitCode).toBe(1)
    expect(result.report?.schemaVersion).toBe(2)
    expect(result.report?.summary.outcome).toBe('fail')
    expect(result.report?.summary.failing).toBeGreaterThan(0)
    expect(result.problem).toBeUndefined()
    // Progress is handed back rather than written to the caller's terminal.
    expect(result.messages.some((m) => m.level === 'info' && /Auditing/.test(m.text))).toBe(true)
    expect(writes.stdout).not.toHaveBeenCalled()
    expect(writes.stderr).not.toHaveBeenCalled()
  })

  it('finds the build itself, and passes a clean one', async () => {
    const cwd = await builtProject(CLEAN)

    const result = await audit({ cwd, cache: false, concurrency: 1 })

    expect(result.outcome).toBe('pass')
    expect(result.exitCode).toBe(0)
    expect(result.report?.summary.pages).toBe(1)
    expect(result.report?.completeness.complete).toBe(true)
  })

  it('says why nothing was audited, rather than returning an empty report', async () => {
    await writeFile(
      path.join(project, 'package.json'),
      '{"name":"site","private":true,"dependencies":{"astro":"^5.0.0"}}',
      'utf8',
    )

    const result = await audit({ cwd: project })

    expect(result.outcome).toBe('not-audited')
    expect(result.exitCode).toBe(2)
    expect(result.report).toBeUndefined()
    expect(result.problem?.message).toMatch(/Astro/)
    expect(writes.stdout).not.toHaveBeenCalled()
    expect(writes.stderr).not.toHaveBeenCalled()
  })

  it('never runs the build unless asked to', async () => {
    // A package.json with a build script that would leave evidence behind.
    await writeFile(
      path.join(project, 'package.json'),
      JSON.stringify({
        name: 'site',
        private: true,
        dependencies: { astro: '^5.0.0' },
        scripts: { build: "node -e \"require('fs').writeFileSync('built', '')\"" },
      }),
      'utf8',
    )

    const result = await audit({ cwd: project })

    expect(result.outcome).toBe('not-audited')
    // What it did instead: hand back the build, as a command to pass on.
    expect(result.problem?.next?.map((step) => step.command)).toEqual(['npm run build'])
    await expect(
      import('node:fs/promises').then((fs) => fs.access(path.join(project, 'built'))),
    ).rejects.toThrow()
  })

  it('attaches the command that fixes a problem to the problem', async () => {
    const result = await audit({ directory: SITE, cwd: project, baseline: 'missing.json' })

    expect(result.outcome).toBe('not-audited')
    expect(result.problem?.message).toMatch(/missing\.json/)
    expect(result.problem?.next?.[0]?.command).toMatch(/eaa-kit baseline/)
  })

  it('returns JSON whatever format the config file asks for', async () => {
    const cwd = await builtProject(CLEAN)
    await writeFile(
      path.join(cwd, 'eaa.config.json'),
      JSON.stringify({ audit: { format: 'sarif', failOn: 'critical' } }),
      'utf8',
    )

    const result = await audit({ cwd, cache: false, concurrency: 1 })

    expect(result.report?.summary.failOn).toBe('critical')
    expect(result.messages[0]?.text).toMatch(/Defaults from eaa\.config\.json/)

    const ignored = await audit({ cwd, config: false, cache: false, concurrency: 1 })
    expect(ignored.report?.summary.failOn).toBe('serious')
  })

  it('reports a config file it cannot read as a problem, not a throw', async () => {
    const cwd = await builtProject(CLEAN)
    await writeFile(path.join(cwd, 'eaa.config.json'), '{"audit": {"failOn": "loud"}}', 'utf8')

    const result = await audit({ cwd })

    expect(result.outcome).toBe('not-audited')
    expect(result.problem?.message).toMatch(/failOn/)
  })

  it('keeps two audits run side by side apart', async () => {
    const cwd = await builtProject(CLEAN)
    const seen: AuditMessage[] = []

    const [site, clean] = await Promise.all([
      audit({ directory: SITE, cwd: project, cache: false, concurrency: 1 }),
      audit({ cwd, cache: false, concurrency: 1, onMessage: (m) => seen.push(m) }),
    ])

    expect(site.outcome).toBe('fail')
    expect(clean.outcome).toBe('pass')
    expect(site.report?.summary.pages).toBeGreaterThan(1)
    expect(clean.report?.summary.pages).toBe(1)
    // Each caller's progress callback hears its own run and no other.
    expect(seen).toEqual(clean.messages)
  })
})
