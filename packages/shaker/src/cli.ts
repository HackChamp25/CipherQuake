#!/usr/bin/env node
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { loadConfig } from './config.ts'
import { htmlReport, terminalSummary } from './report.ts'
import { stopEverything } from './run-command.ts'
import { shake } from './shake.ts'
import { ShakeError } from './types.ts'

const HELP = `cipherquake shake <config> [options]

Plants bugs in a temporary copy of your code, one at a time, and reports which
ones your tests miss. It runs the commands in the config, so only use configs
and code you trust.

  --target <folder>   Code to test. Overrides the config
  --only <id,id>      Run only these mutations
  --jobs <n>          Copies to work on at once
  --json <file>       Write the full results
  --html <file>       Write the kill board
  --museum <url>      Where exhibit links point (default https://cipherquake.vercel.app/museum)

Exit codes: 0 no survivors, 1 at least one survivor, 2 the run could not be trusted.
`

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      target: { type: 'string' }, only: { type: 'string' }, jobs: { type: 'string' },
      json: { type: 'string' }, html: { type: 'string' },
      museum: { type: 'string', default: 'https://cipherquake.vercel.app/museum' },
      help: { type: 'boolean', short: 'h', default: false },
    },
  })
  const [verb, path, ...rest] = positionals
  if (values.help) {
    process.stdout.write(HELP)
    return 0
  }
  if (verb !== 'shake' || !path || rest.length > 0) throw new ShakeError(HELP)
  if (!/^https?:\/\//.test(values.museum)) throw new ShakeError('--museum must be an http or https address.')
  const jobs = values.jobs === undefined ? undefined : Number(values.jobs)
  if (jobs !== undefined && !(Number.isInteger(jobs) && jobs > 0)) throw new ShakeError('--jobs must be a whole number above zero.')

  const { config, configDir } = await loadConfig(path)
  const report = await shake(config, {
    configDir,
    ...(values.target !== undefined && { target: resolve(values.target) }),
    ...(values.only !== undefined && { only: values.only.split(',').map((s) => s.trim()) }),
    ...(jobs !== undefined && { jobs }),
    onProgress: (message) => process.stderr.write(`${message}\n`),
  })
  if (values.json) writeFileSync(values.json, `${JSON.stringify(report, null, 2)}\n`)
  if (values.html) writeFileSync(values.html, htmlReport(report, values.museum))
  process.stdout.write(terminalSummary(report))
  return report.counts.survived > 0 ? 1 : 0
}

// On Ctrl+C, stop the running tests. The run then ends with an error and removes its copies.
let interrupted = false
const stop = () => {
  if (interrupted) process.exit(130)
  interrupted = true
  process.stderr.write('\nStopping. Press Ctrl+C again to quit at once.\n')
  stopEverything()
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)

try {
  process.exitCode = await main()
} catch (error) {
  const expected = error instanceof ShakeError || (error instanceof TypeError && 'code' in error)
  process.stderr.write(`${expected ? (error as Error).message : String(error instanceof Error ? error.stack : error)}\n`)
  process.exitCode = 2
}
