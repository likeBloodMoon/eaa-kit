import { spawn, spawnSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import path from 'node:path'
import { glob } from 'tinyglobby'
import { exists, isDirectory, toPosix } from '../fs.ts'
import { DEFAULT_EXCLUDE } from './collect.ts'
import type { Unmeasured } from './completeness.ts'
import { candidateOutputs } from './frameworks.ts'

/**
 * Working out what to audit when nobody said.
 *
 * `eaa-kit audit ./dist` assumes the reader knows which directory their builder
 * fills, that it has been built, and that it produces HTML at all — three
 * assumptions that are wrong often enough to be the main thing standing between
 * installing this tool and getting a report out of it. A Next.js project fails
 * all three at once.
 *
 * So with no directory and no --url, the tool works it out: an existing build
 * output if there is one, the project's own build if there is not, and the
 * project's server if the build produces nothing browsable. Naming a directory
 * or passing --url skips all of it.
 */

/**
 * Ports the common servers use, tried if nothing is announced: Next and Remix,
 * Astro, Vite dev and preview, Angular, Gatsby, Hugo, Jekyll, and the usual
 * fallbacks.
 */
const KNOWN_PORTS = [3000, 4321, 5173, 4173, 4200, 8000, 1313, 4000, 8080, 3001]

/** How long to wait for a started server to answer. */
const SERVER_START_TIMEOUT_MS = 90_000

export interface PackageJson {
  scripts?: Record<string, string>
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  /** Corepack's `name@version`, e.g. `pnpm@10.4.1`. */
  packageManager?: string
  /** npm and yarn workspaces: an array, or yarn's `{ packages }`. */
  workspaces?: string[] | { packages?: string[] }
}

export async function readPackageJson(cwd: string): Promise<PackageJson | undefined> {
  try {
    return JSON.parse(await readFile(path.join(cwd, 'package.json'), 'utf8')) as PackageJson
  } catch {
    return undefined
  }
}

export interface DenoConfig {
  tasks?: Record<string, string>
}

/**
 * `deno.json` or `deno.jsonc`, the config of a Deno project, which may have no
 * package.json at all. Undefined when there is neither, or it does not parse.
 */
export async function readDenoConfig(cwd: string): Promise<DenoConfig | undefined> {
  for (const name of ['deno.json', 'deno.jsonc']) {
    let source: string
    try {
      source = await readFile(path.join(cwd, name), 'utf8')
    } catch {
      continue
    }
    try {
      return JSON.parse(withoutComments(source)) as DenoConfig
    } catch {
      return undefined
    }
  }
  return undefined
}

/**
 * JSONC to JSON: comments out, strings untouched. A task is often a command
 * with a URL in it, so `//` inside a string is not a comment.
 */
function withoutComments(source: string): string {
  let out = ''
  for (let i = 0; i < source.length; i++) {
    const char = source[i]
    if (char === '"') {
      const start = i
      for (i++; i < source.length && source[i] !== '"'; i++) if (source[i] === '\\') i++
      out += source.slice(start, i + 1)
    } else if (char === '/' && source[i + 1] === '/') {
      while (i < source.length && source[i] !== '\n') i++
      out += '\n'
    } else if (char === '/' && source[i + 1] === '*') {
      i = source.indexOf('*/', i + 2)
      if (i === -1) break
      i++
    } else {
      out += char
    }
  }
  // Trailing commas are allowed in JSONC and not in JSON.
  return out.replace(/,(\s*[}\]])/g, '$1')
}

export type PackageManager = 'pnpm' | 'yarn' | 'bun' | 'deno' | 'npm'

const MANAGERS: readonly PackageManager[] = ['pnpm', 'yarn', 'bun', 'deno', 'npm']

/** Lockfiles, in the order they are believed when more than one is present. */
const LOCKFILES: ReadonlyArray<readonly [string, PackageManager]> = [
  ['pnpm-lock.yaml', 'pnpm'],
  ['yarn.lock', 'yarn'],
  // Bun 1.2 writes a text lockfile; earlier versions the binary one.
  ['bun.lock', 'bun'],
  ['bun.lockb', 'bun'],
  ['deno.lock', 'deno'],
  ['package-lock.json', 'npm'],
  ['npm-shrinkwrap.json', 'npm'],
]

export interface PackageManagerFinding {
  manager: PackageManager
  /** What decided it, for `eaa-kit detect`. */
  evidence: string
}

/**
 * The package manager this project uses, and how that was decided.
 *
 * Running the wrong one either fails or, worse, silently installs a second
 * dependency tree, so this is read rather than guessed: corepack's
 * `packageManager` field first, because it is the project saying so outright,
 * then a lockfile. An app inside a monorepo has no lockfile of its own, so the
 * search walks up to the repository root, and no further: a lockfile above the
 * repository belongs to somebody else's project.
 */
export async function findPackageManager(cwd: string): Promise<PackageManagerFinding> {
  let dir = path.resolve(cwd)
  for (;;) {
    const declared = (await readPackageJson(dir))?.packageManager
    const name = typeof declared === 'string' ? declared.split('@')[0] : undefined
    const known = MANAGERS.find((manager) => manager === name)
    if (known !== undefined) {
      return { manager: known, evidence: `package.json declares packageManager ${declared}` }
    }
    for (const [file, manager] of LOCKFILES) {
      if (await exists(path.join(dir, file))) {
        const where = path.relative(cwd, path.join(dir, file)) || file
        return { manager, evidence: `found ${toPosix(where)}` }
      }
    }
    // A Deno project before its first lockfile still has its config.
    for (const file of ['deno.json', 'deno.jsonc']) {
      if (await exists(path.join(dir, file))) {
        const where = path.relative(cwd, path.join(dir, file)) || file
        return { manager: 'deno', evidence: `found ${toPosix(where)}` }
      }
    }
    const parent = path.dirname(dir)
    if (parent === dir || (await exists(path.join(dir, '.git')))) break
    dir = parent
  }
  return { manager: 'npm', evidence: 'no lockfile, so npm' }
}

export async function detectPackageManager(cwd: string): Promise<PackageManager> {
  return (await findPackageManager(cwd)).manager
}

/**
 * The first build directory that exists and actually holds HTML.
 *
 * Existence alone is not enough: `.next/` exists after any Next.js build and
 * holds no browsable page, and `public/` exists in most projects and holds
 * assets. What makes a directory the build output is that there is HTML in it.
 */
export async function findBuildOutput(cwd: string): Promise<string | undefined> {
  // Framework-aware and ordered: `out/` before `dist/` in a Next.js project,
  // `_site/` in an Eleventy one, and whatever the config names before either.
  const candidates = await candidateOutputs(cwd, await readPackageJson(cwd))
  for (const candidate of candidates) {
    const directory = path.join(cwd, candidate)
    if (!(await isDirectory(directory))) continue
    const found = await glob(['**/*.html', '**/*.htm'], {
      cwd: directory,
      ignore: [...DEFAULT_EXCLUDE],
      onlyFiles: true,
      dot: false,
    })
    if (found.length > 0) return directory
  }
  return undefined
}

/** Whether a folder has an HTML file directly in it, not only somewhere below. */
async function holdsTopLevelHtml(cwd: string): Promise<boolean> {
  const found = await glob(['*.html', '*.htm'], { cwd, onlyFiles: true, dot: false })
  return found.length > 0
}

/**
 * How to invoke a package-manager script on this platform.
 *
 * Not `shell: true` with an argument array: Node deprecated that in DEP0190
 * because the arguments are concatenated rather than escaped, and it prints a
 * warning into the middle of somebody's build output. Windows still needs a
 * shell — npm and pnpm are `.cmd` shims there, which cannot be spawned
 * directly — so cmd.exe is invoked explicitly with one command string instead.
 */
function scriptCommand(manager: string, script: string): { command: string; args: string[] } {
  // Deno runs package.json scripts as tasks; `deno run` would execute a file.
  const verb = manager === 'deno' ? 'task' : 'run'
  if (process.platform !== 'win32') return { command: manager, args: [verb, script] }
  return {
    command: process.env['ComSpec'] ?? 'cmd.exe',
    args: ['/d', '/s', '/c', `${manager} ${verb} ${script}`],
  }
}

export interface ScriptRun {
  ok: boolean
  /** What was run, for the message when it fails. */
  command: string
}

/**
 * Run one of the project's own scripts and wait for it.
 *
 * stdio is inherited so the build's output goes where the user expects it. This
 * runs project code, which is what a build-time tool does — the Astro
 * integration already audits from inside one — but it is announced first and
 * `--no-build` turns it off.
 */
export async function runScript(cwd: string, script: string): Promise<ScriptRun> {
  const manager = await detectPackageManager(cwd)
  const command = `${manager} ${manager === 'deno' ? 'task' : 'run'} ${script}`
  return new Promise((resolve) => {
    const { command: bin, args } = scriptCommand(manager, script)
    const child = spawn(bin, args, { cwd, stdio: ['ignore', 'inherit', 'inherit'] })
    child.on('error', () => resolve({ ok: false, command }))
    child.on('close', (code) => resolve({ ok: code === 0, command }))
  })
}

export interface RunningServer {
  origin: string
  stop: () => Promise<void>
}

/** Whether something is answering HTTP there yet. */
async function answers(origin: string): Promise<boolean> {
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 2000)
    try {
      await fetch(origin, { signal: controller.signal })
      return true
    } finally {
      clearTimeout(timer)
    }
  } catch {
    return false
  }
}

/**
 * Start the project's server and wait until it answers.
 *
 * The origin is taken from whatever the server prints, since a project may be
 * on any port, and only falls back to probing the common ones. Returns undefined
 * if nothing came up before the timeout, having already stopped the process.
 */
export interface StartServerOptions {
  /** Run this instead of a package script, e.g. Next's standalone server.js. */
  command?: { bin: string; args: string[]; cwd?: string }
}

/** A port nothing is listening on right now, from the operating system. */
async function freePort(): Promise<number | undefined> {
  return new Promise((resolve) => {
    const probe = createServer()
    probe.once('error', () => resolve(undefined))
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address()
      const port = typeof address === 'object' && address !== null ? address.port : undefined
      probe.close(() => resolve(port))
    })
  })
}

export async function startServer(
  cwd: string,
  script: string,
  options: StartServerOptions = {},
): Promise<RunningServer | undefined> {
  const manager = await detectPackageManager(cwd)
  const { command: bin, args } =
    options.command === undefined
      ? scriptCommand(manager, script)
      : { command: options.command.bin, args: options.command.args }
  // Offered through PORT, which Next, Nuxt, Remix and most Node servers read,
  // so a server already on 3000 is not mistaken for this one. A server that
  // ignores it announces its own address, and that is taken instead.
  const port = await freePort()
  const child = spawn(bin, args, {
    cwd: options.command?.cwd ?? cwd,
    env: port === undefined ? process.env : { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
    // Its own process group, so the whole tree can be signalled. `npm run start`
    // spawns the real server as a grandchild: signalling npm alone leaves that
    // grandchild running, and its pipes hold this process open after the report
    // has been written.
    detached: process.platform !== 'win32',
  })

  let announced: string | undefined
  const watch = (chunk: Buffer): void => {
    // Colour codes are stripped first: Next prints its URL between two of them,
    // and 0.0.0.0 is a server listening everywhere, reachable as localhost.
    // biome-ignore lint/suspicious/noControlCharactersInRegex: matching ANSI escapes is the point
    const text = String(chunk).replace(/\u001b\[[0-9;]*m/g, '')
    const match = /https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1?\]):(\d{2,5})/.exec(text)
    if (match && announced === undefined) announced = `http://localhost:${match[1]}`
  }
  child.stdout?.on('data', watch)
  child.stderr?.on('data', watch)

  let stopped = false
  const stop = async (): Promise<void> => {
    if (stopped) return
    stopped = true

    // The group, not the process: see `detached` above.
    const signal = (name: NodeJS.Signals): void => {
      try {
        if (child.pid === undefined) return
        if (process.platform === 'win32') {
          // Windows has no process groups to signal. Killing cmd.exe alone
          // leaves the server it started running, holding its port and its
          // directory, so the whole tree goes, forcibly: Windows has no
          // SIGTERM for a console process to catch anyway.
          spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
        } else {
          process.kill(-child.pid, name)
        }
      } catch {
        // Already gone, which is the outcome wanted anyway.
      }
    }

    if (child.exitCode === null && child.signalCode === null) {
      signal('SIGTERM')
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => {
          // A server that ignores SIGTERM would otherwise hold this open.
          signal('SIGKILL')
          resolve()
        }, 5000)
        child.once('close', () => {
          clearTimeout(timer)
          resolve()
        })
      })
    }

    // Even a dead child's pipes keep the event loop alive while they are open,
    // which is what made the process hang after the report was written.
    child.stdout?.destroy()
    child.stderr?.destroy()
    child.unref()
  }

  const deadline = Date.now() + SERVER_START_TIMEOUT_MS
  while (Date.now() < deadline) {
    if (child.exitCode !== null) return undefined
    const ports = port === undefined ? KNOWN_PORTS : [port, ...KNOWN_PORTS]
    for (const origin of announced === undefined
      ? ports.map((candidate) => `http://localhost:${candidate}`)
      : [announced]) {
      if (await answers(origin)) return { origin, stop }
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }

  await stop()
  return undefined
}

/** What auditing with no arguments decided to do. */
export interface AutoSource {
  /** Build directory to audit, when the project produced browsable HTML. */
  directory?: string
  /** Site to crawl, when it did not. */
  url?: string
  /**
   * Pages the project's build says it has, as URLs on `url`'s server: the crawl
   * starts from these as well as from `url`.
   */
  seeds?: string[]
  /** Parts of the site known to exist that the crawl has no list of. */
  unreachable?: Unmeasured[]
  /**
   * The sites in this monorepo, when there are several and nothing decides
   * between them: directories relative to the root, for the reader to choose.
   */
  sites?: string[]
  /**
   * The command that would build the site, when nothing was built and
   * `noBuild` stopped this running it. The reader asked for no build, so the
   * honest next step is the build they can run themselves.
   */
  unbuilt?: string
  /** Called when the audit is done, to stop anything this started. */
  cleanup?: () => Promise<void>
  /** What was done, for the reader. One line per step. */
  steps: string[]
}

export interface AutoDetectOptions {
  /** Never run the project's build or start its server. */
  noBuild?: boolean
  /** Announce each step as it is decided. */
  onStep?: (message: string) => void
}

/**
 * Work out what to audit in this project, building or serving it if need be.
 *
 * Returns undefined when there is nothing it can do, leaving the caller to
 * explain — it has better context for the message than this does.
 */
export async function autoDetectSource(
  cwd: string,
  options: AutoDetectOptions = {},
): Promise<AutoSource | undefined> {
  const steps: string[] = []
  const step = (message: string): void => {
    steps.push(message)
    options.onStep?.(message)
  }

  const existing = await findBuildOutput(cwd)
  if (existing !== undefined) {
    step(`Found a build in ${path.relative(cwd, existing) || '.'}/`)
    return { directory: existing, steps }
  }

  const pkg = await readPackageJson(cwd)

  // A CMS is detected and then left alone. Everything below either runs the
  // project's build or starts its server, and for WordPress, TYPO3, Rails or
  // Django that means spawning a stateful, usually container-backed stack that
  // may touch a database — which is a great deal more than an accessibility
  // audit was asked to do, and not something to do to somebody's machine
  // uninvited. A package.json here belongs to a theme's asset build, so
  // `npm run build` would produce stylesheets and no pages, and `npm start`
  // could hand back a dev server for the wrong thing entirely.
  const { detectFramework } = await import('./frameworks.ts')
  const detected = await detectFramework(cwd, pkg)

  // The root of a monorepo is not a site; its packages are. One site is the
  // answer, and it is audited as though the command had been run inside it.
  // Several need somebody to choose, since auditing all of them at once would
  // mix their pages into one report.
  if (detected === undefined) {
    const { findWorkspaceSites } = await import('./workspaces.ts')
    const workspace = await findWorkspaceSites(cwd)
    const sites = workspace?.sites ?? []
    const only = sites[0]
    if (sites.length === 1 && only !== undefined) {
      step(`This is a monorepo with one site, in ${only.dir}/`)
      const inner = await autoDetectSource(path.join(cwd, only.dir), options)
      return inner === undefined ? { steps } : { ...inner, steps: [...steps, ...inner.steps] }
    }
    if (sites.length > 1) {
      step(
        `This is a monorepo with ${sites.length} sites: ${sites.map((site) => site.dir).join(', ')}`,
      )
      return { steps, sites: sites.map((site) => site.dir) }
    }
  }
  if (detected !== undefined && detected.framework.outputs.length === 0) {
    step(`${detected.framework.name} renders on a server and writes no HTML to disk`)
    return { steps }
  }

  if (pkg === undefined) {
    // No package.json and no framework: a site written by hand, whose source is
    // the site. Only the top level is looked at, so a home directory full of
    // saved web pages somewhere below it is not mistaken for a project.
    if (detected === undefined && (await holdsTopLevelHtml(cwd))) {
      step('Found hand-written HTML in this folder')
      return { directory: cwd, steps }
    }
    return undefined
  }

  const scripts = pkg.scripts ?? {}
  if (options.noBuild) {
    return scripts['build'] === undefined
      ? undefined
      : { steps, unbuilt: await scriptLabel(cwd, 'build') }
  }

  // Nothing built yet. The project knows how to build itself, so ask it to,
  // rather than telling somebody to go and do it and come back.
  if (scripts['build'] !== undefined) {
    step('No build found; running the project build first')
    const built = await runScript(cwd, 'build')
    if (!built.ok) {
      step(`${built.command} failed`)
      return { steps }
    }
    const produced = await findBuildOutput(cwd)
    if (produced !== undefined) {
      step(`Built ${path.relative(cwd, produced) || '.'}/`)
      return { directory: produced, steps }
    }
  }

  // Built and still no HTML anywhere: the site renders on a server. Start it
  // and audit what it actually serves, which is the only honest view of it.
  if (detected?.framework.id === 'next') return serveNext(cwd, scripts, steps, step)

  const serveScript = ['start', 'preview', 'serve'].find((name) => scripts[name] !== undefined)
  if (serveScript === undefined) return { steps }

  const shown = await scriptLabel(cwd, serveScript)
  step(`This site renders on a server; starting it with ${shown}`)
  const server = await startServer(cwd, serveScript)
  if (server === undefined) {
    step(`Could not start the site with ${shown}`)
    return { steps }
  }

  step(`Auditing ${server.origin}`)
  return { url: server.origin, cleanup: server.stop, steps }
}

/**
 * Serve a Next.js build and list its pages from the build's own manifests.
 *
 * Never `next dev`: the development overlay and unoptimised output are not the
 * site anybody visits. A standalone build is served by the server.js it wrote,
 * when the static files were copied beside it as Next's docs say; otherwise by
 * `next start`, which serves any build.
 */
async function serveNext(
  cwd: string,
  scripts: Record<string, string>,
  steps: string[],
  step: (message: string) => void,
): Promise<AutoSource> {
  const { nextPageUrl, nextRoutes, readNextConfig } = await import('./next.ts')
  const config = await readNextConfig(cwd)
  const dist = config.distDir ?? '.next'
  const standalone = path.join(cwd, dist, 'standalone')

  let options: StartServerOptions | undefined
  let how: string
  if (
    config.output === 'standalone' &&
    (await exists(path.join(standalone, 'server.js'))) &&
    (await exists(path.join(standalone, dist, 'static')))
  ) {
    options = { command: { bin: process.execPath, args: ['server.js'], cwd: standalone } }
    how = `node ${toPosix(path.join(dist, 'standalone', 'server.js'))}`
  } else if (scripts['start'] !== undefined) {
    how = await scriptLabel(cwd, 'start')
  } else {
    const bin = path.join(cwd, 'node_modules', 'next', 'dist', 'bin', 'next')
    if (!(await exists(bin))) return { steps }
    options = { command: { bin: process.execPath, args: [bin, 'start'] } }
    how = 'next start'
  }

  step(`This site renders on a server; starting it with ${how}`)
  const server = await startServer(cwd, 'start', options)
  if (server === undefined) {
    step(`Could not start the site with ${how}`)
    return { steps }
  }

  const routes = await nextRoutes(cwd)
  if (routes === undefined) {
    step(`Auditing ${server.origin}`)
    return { url: server.origin, cleanup: server.stop, steps }
  }

  const url = nextPageUrl(server.origin, routes, '/')
  const seeds = routes.pages.map((page) => nextPageUrl(server.origin, routes, page))
  step(
    `Read ${seeds.length} ${seeds.length === 1 ? 'page' : 'pages'} from the Next.js build manifests`,
  )
  step(`Auditing ${url}`)
  return {
    url,
    seeds,
    ...(routes.dynamic.length === 0
      ? {}
      : {
          unreachable: routes.dynamic.map((route) => ({
            location: `${routes.basePath}${route}`,
            reason:
              'a dynamic route rendered on request, with no list of its pages: only pages that links reached were audited',
          })),
        }),
    cleanup: server.stop,
    steps,
  }
}

/** How a script is run here, for a message: `pnpm run start`. */
async function scriptLabel(cwd: string, script: string): Promise<string> {
  const manager = await detectPackageManager(cwd)
  return `${manager} ${manager === 'deno' ? 'task' : 'run'} ${script}`
}
