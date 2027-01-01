import { execFile, execFileSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { describe, expect, it } from 'vitest'
import { challenges, isFlag, levels } from '../src/index.ts'
import { flagHashes } from '../src/flags.ts'

const here = fileURLToPath(new URL('..', import.meta.url))
const env = { ...process.env, PYTHONDONTWRITEBYTECODE: '1' }
const ids = challenges.map((c) => c.id).sort()

/** Some systems call it python, others python3. On Windows, python3 may be a shortcut to the shop. */
const python = ['python', 'python3'].find((name) => {
  try {
    return execFileSync(name, ['-c', 'import sys; print(sys.version_info >= (3, 8))'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() === 'True'
  } catch {
    return false
  }
})

it('has seven challenges at every level, in order', () => {
  expect(challenges.map((c) => c.level)).toEqual(levels.flatMap((l) => Array<string>(7).fill(l)))
  expect(new Set(ids).size).toBe(ids.length)
})

it('has a flag, a handout and a solution for each challenge, and nothing left over', () => {
  expect(Object.keys(flagHashes).sort()).toEqual(ids)
  expect(readdirSync(`${here}handouts`, { withFileTypes: true }).filter((f) => f.isDirectory() && f.name !== '__pycache__').map((f) => f.name).sort()).toEqual(ids)
  expect(readdirSync(`${here}solutions`).filter((f) => f.endsWith('.py') && f !== 'common.py').map((f) => f.slice(0, -3)).sort()).toEqual(ids)
})

it('rejects wrong flags', () => {
  for (const guess of ['', 'cq{}', 'cq{wrong}']) expect(isFlag('old-shift', guess)).toBe(false)
  expect(isFlag('no-such-challenge', 'cq{wrong}')).toBe(false)
})

// Without Python these would prove nothing, so CI must fail rather than skip.
it('finds Python when it must', () => {
  if (process.env['CI']) expect(python).toBeDefined()
})

describe.skipIf(!python)('with Python', () => {
  it('ships downloads that match the handouts, without spoilers', () => {
    execFileSync(python!, [`${here}test/check_downloads.py`], { env, stdio: 'pipe' })
  })

  // One at a time: five solvers at once starved the slower suites of processor time.
  it.each(ids)('%s can be solved from its handout alone', async (id) => {
    const { stdout } = await promisify(execFile)(python!, [`${here}solutions/${id}.py`], { env })
    expect(isFlag(id, stdout)).toBe(true)
    expect(isFlag(id, ` ${stdout}\n`)).toBe(true)
  })
})
