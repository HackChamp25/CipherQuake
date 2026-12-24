import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { runCommand } from './run-command.ts'
import { ShakeError, type Outcome, type Report, type Result, type ShakeConfig } from './types.ts'
import { copyFiles, fingerprint, isInside, listFiles, mutateText, withMutation } from './workspace.ts'

export interface ShakeOptions {
  configDir: string
  target?: string
  only?: string[]
  jobs?: number
  onProgress?: (message: string) => void
}

type Verdict = Pick<Result, 'outcome' | 'decidedBy' | 'output'>

export async function shake(config: ShakeConfig, options: ShakeOptions): Promise<Report> {
  const { configDir, only } = options
  const say = options.onProgress ?? (() => undefined)
  const started = Date.now()
  const targetPath = options.target ?? (config.target && resolve(configDir, config.target))
  if (!targetPath) throw new ShakeError('No target. Set it in the config or pass --target.')
  if (!existsSync(targetPath)) throw new ShakeError(`Target not found: ${targetPath}`)
  const target = realpathSync.native(targetPath)

  const unknown = only?.filter((id) => !config.mutations.some((m) => m.id === id)) ?? []
  if (unknown.length > 0) throw new ShakeError(`No mutation called ${unknown.join(', ')}.`)
  const mutations = only ? config.mutations.filter((m) => only.includes(m.id)) : config.mutations

  // Check every edit against the source before spending any time on tests.
  const files = listFiles(config, target, configDir)
  const byPath = new Map(files.map((f) => [f.to, f.from]))
  for (const m of mutations) {
    const from = byPath.get(m.file)
    if (from === undefined) throw new ShakeError(`Mutation ${m.id}: ${m.file} is not in the target.`)
    mutateText(readFileSync(from, 'utf8'), m)
  }

  const before = fingerprint(files)
  const base = realpathSync.native(mkdtempSync(join(tmpdir(), 'cipherquake-shake-')))
  const jobs = Math.max(1, Math.min(options.jobs ?? Math.min(4, Math.floor(availableParallelism() / 2)), mutations.length))
  const timeout = config.timeoutSeconds ?? 120
  try {
    if (isInside(target, base)) throw new ShakeError('The temporary folder is inside the target. Set TMPDIR (or TEMP) to somewhere else.')
    const copies = Array.from({ length: jobs }, (_, i) => join(base, `copy-${i + 1}`))
    say(`Copying ${files.length.toLocaleString('en-GB')} files, ${jobs} ${jobs === 1 ? 'copy' : 'copies'}`)
    for (const copy of copies) copyFiles(files, copy)

    const judge = async (copy: string): Promise<Verdict> => {
      if (config.build) {
        const built = await runCommand(config.build, copy, configDir, timeout)
        if (built.status !== 'passed')
          return { outcome: built.status === 'failed' ? 'build-failed' : 'timed-out', decidedBy: config.build.name, output: built.output }
      }
      for (const test of config.tests) {
        const ran = await runCommand(test, copy, configDir, timeout)
        if (ran.status !== 'passed')
          return { outcome: ran.status === 'failed' ? 'killed' : 'timed-out', decidedBy: test.name, output: ran.output }
      }
      return { outcome: 'survived', decidedBy: null, output: '' }
    }
    const checkUnchanged = async (copy: string, problem: string) => {
      const v = await judge(copy)
      if (v.outcome !== 'survived') throw new ShakeError(`${problem} “${v.decidedBy}” ${v.outcome === 'timed-out' ? 'timed out' : 'failed'}.\n${v.output}`)
    }

    say('Running the tests on unmodified code')
    await inParallel(copies, (copy) => checkUnchanged(copy, 'The unmodified code does not pass its own tests, so no result would mean anything.'))

    const results = new Map<string, Result>()
    const queue = [...mutations]
    await inParallel(copies, async (copy) => {
      for (let m = queue.shift(); m; m = queue.shift()) {
        const from = performance.now()
        const verdict = await withMutation(copy, m, () => judge(copy))
        const outcome: Outcome = verdict.outcome === 'survived' && m.maybeEquivalent ? 'possibly-equivalent' : verdict.outcome
        results.set(m.id, { mutation: m, ...verdict, outcome, seconds: (performance.now() - from) / 1000 })
        say(`${results.size}/${mutations.length} ${m.id}: ${outcome}`)
      }
      // Catches flaky tests, and mutants that left something behind in this copy.
      await checkUnchanged(copy, 'The unmodified code passed at the start but not at the end, so these results are unreliable.')
    })

    if (fingerprint(files) !== before) throw new ShakeError('The original files changed during the run, so these results are unreliable.')
    return summarise(config, mutations.map((m) => results.get(m.id)!), started)
  } finally {
    rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
  }
}

/** Wait for every worker, even after a failure, so nothing still runs during clean-up. */
async function inParallel<T>(items: T[], work: (item: T) => Promise<void>): Promise<void> {
  for (const r of await Promise.allSettled(items.map(work))) if (r.status === 'rejected') throw r.reason
}

function summarise(config: ShakeConfig, results: Result[], started: number): Report {
  const counts: Record<Outcome, number> = { killed: 0, survived: 0, 'timed-out': 0, 'build-failed': 0, 'possibly-equivalent': 0 }
  for (const r of results) counts[r.outcome]++
  const decided = counts.killed + counts.survived
  return {
    format: 'cipherquake-shake/1',
    name: config.name,
    startedAt: new Date(started).toISOString(),
    seconds: (Date.now() - started) / 1000,
    hadBuildStep: config.build !== undefined,
    tests: config.tests.map((t) => t.name),
    notes: config.notes ?? [],
    score: decided > 0 ? { killed: counts.killed, decided } : null,
    counts,
    results,
  }
}
