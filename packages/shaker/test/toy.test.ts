import { expect, it } from 'vitest'
import { toyResults } from '../results/toy.ts'
import { bugs } from '@cipherquake/bug-library'
import { runBothSuites } from '../scripts/toy-runs.ts'

it('a fresh run of both toy suites matches the results on the website', async () => {
  expect(await runBothSuites()).toEqual(toyResults)
}, 180_000)

it('the everyday suite misses every Museum bug and the thorough suite catches them all', () => {
  const museum = toyResults.filter((r) => r.id === r.exhibit)
  expect(museum).toHaveLength(bugs.length)
  for (const r of museum) expect([r.everyday, r.thorough]).toEqual(['survived', 'killed'])
})
