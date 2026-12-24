import { fileURLToPath } from 'node:url'
import type { ToyResults } from '../results/types.ts'
import { shake } from '../src/index.ts'
import everyday from '../targets/toy/everyday.config.ts'
import thorough from '../targets/toy/thorough.config.ts'

const configDir = fileURLToPath(new URL('../targets/toy', import.meta.url))

/** Shake the toy engine with both suites and keep what the website shows. */
export async function runBothSuites(onProgress?: (message: string) => void): Promise<ToyResults> {
  const options = { configDir, jobs: 3, ...(onProgress && { onProgress }) }
  const [a, b] = await Promise.all([shake(everyday, options), shake(thorough, options)])
  return a.results.map(({ mutation: m, outcome }, i) => ({
    id: m.id,
    title: m.title,
    description: m.description,
    exhibit: m.exhibit ?? null,
    everyday: outcome,
    thorough: b.results[i]!.outcome,
  }))
}
