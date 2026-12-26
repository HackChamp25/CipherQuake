import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type * as Engine from '@cipherquake/toy-engine'
import { findBug, subjectFor, type DemoStep, type Subject } from '../src/index.ts'

const SEEDS = Array.from({ length: 12 }, (_, i) => `seed-${i}`)
const engineSource = fileURLToPath(new URL('../../toy-engine/src', import.meta.url))
const scratch = fileURLToPath(new URL('../../toy-engine/.tmp', import.meta.url))

/** The full acceptance suite for one exhibit. Each exhibit gets its own file so they run in parallel. */
export function exhibitSuite(id: string): void {
  const bug = findBug(id)
  if (!bug) throw new Error(`No exhibit called ${id}`)
  const dir = `${scratch}/${id}`
  beforeAll(() => { mkdirSync(scratch, { recursive: true }) })
  afterAll(() => { rmSync(dir, { recursive: true, force: true }) })

  describe('demo', () => {
    it.each(SEEDS)('correct version resists, broken version falls (%s)', (seed) => {
      const steps: DemoStep[] = []
      const safe = bug.demo.run(subjectFor(bug, 'correct'), seed, (s) => steps.push(s))
      expect(safe.attackSucceeded, safe.headline).toBe(false)
      expect(steps.some((s) => s.tremor === 'quake')).toBe(false)

      steps.length = 0
      const hit = bug.demo.run(subjectFor(bug, 'broken'), seed, (s) => steps.push(s))
      expect(hit.attackSucceeded, hit.headline).toBe(true)
      expect(steps.at(-1)!.tremor).toBe('quake')
      expect(steps.length).toBeGreaterThanOrEqual(3)
    })
  })

  describe('tests', () => {
    it('offers at least two that detect and two that do not', () => {
      expect(bug.tests.filter((t) => t.detects).length).toBeGreaterThanOrEqual(2)
      expect(bug.tests.filter((t) => !t.detects).length).toBeGreaterThanOrEqual(2)
      expect(new Set(bug.tests.map((t) => t.id)).size).toBe(bug.tests.length)
    })
    it.each(bug.tests.map((t) => [t.name, t] as const))('%s: passes on correct code, behaves as labelled on broken code', (_, test) => {
      expect(test.run(subjectFor(bug, 'correct'))).toMatchObject({ passed: true })
      expect(test.run(subjectFor(bug, 'broken')).passed).toBe(!test.detects)
    })
  })

  it('source mutation applies once and behaves like the Museum version', async () => {
    const { file, find, replace } = bug.mutation
    const original = readFileSync(`${engineSource}/${file}`, 'utf8').replaceAll('\r\n', '\n')
    expect(original.split(find)).toHaveLength(2)
    cpSync(engineSource, dir, { recursive: true })
    writeFileSync(`${dir}/${file}`, original.replace(find, () => replace))
    const mutated = (await import(/* @vite-ignore */ pathToFileURL(`${dir}/index.ts`).href)) as typeof Engine
    const subject: Subject = {
      kem: mutated.correctKemParts, sig: mutated.correctSigParts, hybrid: mutated.correctHybridParts,
      tool: mutated.correctToolParts, hint: mutated.correctHintParts,
    }
    for (const test of bug.tests) expect(test.run(subject).passed, test.name).toBe(!test.detects)
    expect(bug.demo.run(subject, 'mutant', () => undefined).attackSucceeded).toBe(true)
  })

  it('cites a listed source for every claim, and uses every source', () => {
    const cited = new Set([...bug.story, bug.fix].flatMap((p) => p.sources))
    for (const p of [...bug.story, bug.fix]) expect(p.sources.length).toBeGreaterThan(0)
    expect([...cited].sort()).toEqual(bug.sources.map((s) => s.id).sort())
  })

  it('highlights lines that exist, in listings of equal length', () => {
    const lines = (c: string) => c.split('\n').length
    const { correct, broken } = bug.code
    expect(lines(correct.code)).toBe(lines(broken.code))
    for (const l of [correct, broken]) expect(Math.max(...l.highlight)).toBeLessThanOrEqual(lines(l.code))
  })
}
