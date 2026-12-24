import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { checkConfig, htmlReport, shake, terminalSummary, type Mutation, type ShakeConfig } from '../src/index.ts'
import { mutateText } from '../src/workspace.ts'

let dir: string
let target: string
const leftovers = () => readdirSync(tmpdir()).filter((f) => f.startsWith('cipherquake-shake-'))

const write = (path: string, text: string) => writeFileSync(join(target, path), text)
const mutation = (id: string, find: string, replace: string, more: Partial<Mutation> = {}): Mutation =>
  ({ id, title: `Title ${id}`, description: `Description ${id}`, file: 'lib.mjs', find, replace, ...more })
const config = (mutations: Mutation[], more: Partial<ShakeConfig> = {}): ShakeConfig => ({
  name: 'Fixture',
  build: { name: 'Syntax check', command: ['{node}', '--check', 'lib.mjs'] },
  tests: [{ name: 'Unit tests', command: ['{node}', 'test.mjs'] }],
  timeoutSeconds: 15,
  mutations,
  ...more,
})
const run = (c: ShakeConfig, jobs = 2) => shake(c, { configDir: dir, target, jobs })

beforeEach(() => {
  dir = realpathSync(mkdtempSync(join(tmpdir(), 'shaker-test-')))
  target = join(dir, 'target')
  mkdirSync(target)
  write('lib.mjs', 'export const add = (a, b) => a + b\nexport const isBig = (n) => n > 10\nexport const twice = (n) => 2 * n\n')
  write('test.mjs', "import { add, twice } from './lib.mjs'\nif (add(2, 3) !== 5 || twice(4) !== 8) { console.log('wrong answer'); process.exit(1) }\n")
})
afterEach(() => { rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }) })

describe('outcomes', () => {
  it('tells all five apart, and scores only killed and survived', async () => {
    const before = readFileSync(join(target, 'lib.mjs'), 'utf8')
    const report = await run(config([
      mutation('kill', 'a + b', 'a - b'),
      mutation('survive', 'n > 10', 'n > 99', { exhibit: 'dead-check' }),
      mutation('broken', 'a + b', 'a +* b'),
      mutation('same', '2 * n', 'n * 2', { maybeEquivalent: 'Multiplication commutes.' }),
      mutation('hang', '2 * n', '{ for (;;); }'),
    ], { timeoutSeconds: 4 }))
    expect(Object.fromEntries(report.results.map((r) => [r.mutation.id, r.outcome]))).toEqual({
      kill: 'killed', survive: 'survived', broken: 'build-failed', same: 'possibly-equivalent', hang: 'timed-out',
    })
    expect(report.score).toEqual({ killed: 1, decided: 2 })
    expect(report.results[0]).toMatchObject({ decidedBy: 'Unit tests', output: 'wrong answer' })
    expect(readFileSync(join(target, 'lib.mjs'), 'utf8')).toBe(before)

    const html = htmlReport(report, 'https://example.org/museum/')
    expect(html).toContain('href="https://example.org/museum/dead-check"')
    expect(html).toContain('1 of 2 planted bugs caught')
    expect(terminalSummary(report)).toContain('Museum exhibit: The Check That Never Ran')
  })

  it('a killed mutant stays killed even if marked as maybe equivalent', async () => {
    const report = await run(config([mutation('kill', 'a + b', 'a - b', { maybeEquivalent: 'Wrong guess.' })]))
    expect(report.results[0]!.outcome).toBe('killed')
  })

  it('names the test that caught the bug, and does not run later ones', async () => {
    write('later.mjs', "import { add } from './lib.mjs'\nif (add(2, 3) !== 5) throw new Error('should not get here')\n")
    const report = await run(config([mutation('kill', 'a + b', 'a - b')], {
      tests: [{ name: 'First', command: ['{node}', 'test.mjs'] }, { name: 'Later', command: ['{node}', 'later.mjs'] }],
    }))
    expect(report.results[0]!.decidedBy).toBe('First')
  })
})

describe('safeguards', () => {
  it('tests write only to the copy, even through a link', async () => {
    const outside = join(dir, 'outside')
    mkdirSync(outside)
    writeFileSync(join(outside, 'data.txt'), 'original')
    symlinkSync(outside, join(target, 'linked'), 'junction')
    symlinkSync(target, join(target, 'loop'), 'junction')
    write('test.mjs', "import { writeFileSync } from 'node:fs'\nwriteFileSync('linked/data.txt', 'overwritten')\nwriteFileSync('lib.mjs.log', 'x')\n")
    await run(config([mutation('survive', 'n > 10', 'n > 99')]))
    expect(readFileSync(join(outside, 'data.txt'), 'utf8')).toBe('original')
    expect(existsSync(join(target, 'lib.mjs.log'))).toBe(false)
  })

  it('stops if a test changes the original', async () => {
    write('test.mjs', `import { appendFileSync } from 'node:fs'\nappendFileSync(${JSON.stringify(join(target, 'lib.mjs'))}, '// changed\\n')\n`)
    await expect(run(config([mutation('survive', 'n > 10', 'n > 99')]))).rejects.toThrow('original files changed')
  })

  it('refuses to start when the unmodified code fails', async () => {
    write('test.mjs', 'process.exit(1)\n')
    await expect(run(config([mutation('kill', 'a + b', 'a - b')]))).rejects.toThrow('does not pass its own tests')
  })

  it('rejects results when one mutant contaminates the copy', async () => {
    write('test.mjs', `import { existsSync, writeFileSync } from 'node:fs'
import { add } from './lib.mjs'
if (existsSync('stale')) process.exit(1)
if (add(2, 3) !== 5) { writeFileSync('stale', ''); process.exit(1) }
`)
    await expect(run(config([mutation('kill', 'a + b', 'a - b')]))).rejects.toThrow('passed at the start but not at the end')
  })

  it('a timeout stops grandchildren too', async () => {
    const pidFile = join(dir, 'pid')
    write('sleeper.mjs', 'setInterval(() => {}, 1000)\n')
    write('test.mjs', `import { spawn } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { add } from './lib.mjs'
if (add(2, 3) !== 5) {
  writeFileSync(${JSON.stringify(pidFile)}, String(spawn(process.execPath, ['sleeper.mjs'], { stdio: 'inherit' }).pid))
  setInterval(() => {}, 1000)
}
`)
    const report = await run(config([mutation('hang', 'a + b', 'a - b')], { timeoutSeconds: 4 }))
    expect(report.results[0]!.outcome).toBe('timed-out')
    const pid = Number(readFileSync(pidFile, 'utf8'))
    await expect.poll(() => { try { process.kill(pid, 0); return 'running' } catch { return 'gone' } }).toBe('gone')
  })

  it('removes its copies, after success and after failure', async () => {
    // Other tests may be running their own copies, so look only at new ones that stay.
    const before = new Set(leftovers())
    await run(config([mutation('kill', 'a + b', 'a - b')]))
    write('test.mjs', 'process.exit(1)\n')
    await expect(run(config([mutation('kill', 'a + b', 'a - b')]))).rejects.toThrow()
    const mine = leftovers().filter((f) => !before.has(f) && existsSync(join(tmpdir(), f, 'copy-1', 'lib.mjs')))
    expect(mine).toEqual([])
  })

  it('output does not reveal where the copy was', async () => {
    write('test.mjs', "import { add } from './lib.mjs'\nif (add(2, 3) !== 5) throw new Error(`in ${process.cwd()} at ${import.meta.url}`)\n")
    const report = await run(config([mutation('kill', 'a + b', 'a - b')]))
    expect(report.results[0]!.output).toContain('in <copy> at <copy>/test.mjs')
    expect(report.results[0]!.output).not.toMatch(/cipherquake-shake-|users/i)
  })

  it('checks every edit before running anything', async () => {
    await expect(run(config([mutation('missing', 'not there', 'x')]))).rejects.toThrow('matches 0')
    await expect(run(config([mutation('twice', 'export', 'x')]))).rejects.toThrow('matches 3')
    await expect(run(config([mutation('outside', 'a', 'b', { file: '../secret' })]))).rejects.toThrow('not in the target')
    await expect(run(config([mutation('ok', 'a + b', 'a - b')], { include: [{ from: 'target', to: '../../escape' }] }))).rejects.toThrow('leaves the copy')
  })

  it('reports a command that does not exist instead of counting a kill', async () => {
    await expect(run(config([mutation('kill', 'a + b', 'a - b')], { tests: [{ name: 'Ghost', command: ['no-such-program-here'] }] })))
      .rejects.toThrow('Could not start')
  })
})

it('edits files with Windows line endings', () => {
  const m = mutation('crlf', 'one\ntwo', 'one\nTWO')
  expect(mutateText('zero\r\none\r\ntwo\r\n', m)).toBe('zero\r\none\r\nTWO\r\n')
})

it('a replacement is literal, even with dollar signs', () => {
  expect(mutateText('a b c', mutation('dollar', 'b', '$& $1'))).toBe('a $& $1 c')
})

it('explains every problem in a config at once', () => {
  const bad = { name: '', tests: [], mutations: [mutation('x', 'a', 'a', { exhibit: 'nope' }), mutation('x', 'a', 'b')] }
  expect(() => checkConfig(bad)).toThrow(/name must be text[^]*tests needs[^]*find and replace are the same[^]*no exhibit called nope[^]*id is used twice/)
})

it('the HTML report escapes everything it did not write', async () => {
  const report = await run(config([mutation('survive', 'n > 10', 'n > 99', { title: '<script>alert(1)</script>', description: '"&\'' })], { name: '<img src=x>' }))
  const html = htmlReport(report, 'http://localhost/"><script>')
  expect(html).not.toMatch(/<script|<img/)
})
