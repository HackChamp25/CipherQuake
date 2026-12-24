// Rewrites results/toy.ts from two real runs. The website shows that file.
import { writeFileSync } from 'node:fs'
import { runBothSuites } from './toy-runs.ts'

const results = await runBothSuites((m) => process.stderr.write(`${m}\n`))
writeFileSync(new URL('../results/toy.ts', import.meta.url), `// Written by scripts/record-toy-results.ts. Do not edit by hand.
import type { ToyResults } from './types.ts'

export const toyResults: ToyResults = ${JSON.stringify(results, null, 2)}
`)
