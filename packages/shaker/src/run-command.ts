import { spawn, spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { stripVTControlCharacters } from 'node:util'
import { ShakeError, type Command } from './types.ts'

export interface CommandResult {
  status: 'passed' | 'failed' | 'timed-out'
  seconds: number
  output: string
}

const KEEP = 4000
const running = new Set<number>()
let stopped = false

/** Stop a command and everything it started, by process id. */
function stopTree(pid: number): void {
  if (process.platform === 'win32') spawnSync('taskkill', ['/T', '/F', '/PID', String(pid)], { stdio: 'ignore' })
  else try { process.kill(-pid, 'SIGKILL') } catch { /* already gone */ }
}

/** Stop every command now, and refuse to start more. */
export function stopEverything(): void {
  stopped = true
  for (const pid of running) stopTree(pid)
}

export function runCommand(command: Command, cwd: string, configDir: string, timeoutSeconds: number): Promise<CommandResult> {
  if (stopped) return Promise.reject(new ShakeError('Stopped.'))
  const [program = '', ...args] = command.command.map((part) =>
    part.replaceAll('{node}', process.execPath).replaceAll('{config}', configDir))
  const started = performance.now()

  return new Promise((resolve, reject) => {
    const child = spawn(program, args, {
      cwd,
      env: { ...process.env, ...command.env },
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: process.platform !== 'win32', // gives the command its own group, so stopTree reaches its children
      windowsHide: true,
    })
    if (child.pid !== undefined) running.add(child.pid)

    let output = ''
    let timedOut = false
    const collect = (chunk: Buffer) => { output = (output + chunk.toString('utf8')).slice(-KEEP * 4) }
    child.stdout.on('data', collect)
    child.stderr.on('data', collect)

    const timer = setTimeout(() => {
      timedOut = true
      if (child.pid !== undefined) stopTree(child.pid)
    }, timeoutSeconds * 1000)

    const finish = () => {
      clearTimeout(timer)
      if (child.pid !== undefined) running.delete(child.pid)
    }
    child.on('error', (error) => {
      finish()
      reject(new ShakeError(`Could not start “${command.name}” (${program}): ${error.message}`))
    })
    child.on('close', (code) => {
      finish()
      if (stopped) {
        reject(new ShakeError('Stopped.'))
        return
      }
      resolve({
        status: timedOut ? 'timed-out' : code === 0 ? 'passed' : 'failed',
        seconds: (performance.now() - started) / 1000,
        output: tidy(output, cwd),
      })
    })
  })
}

/** Plain text without the temporary folder's path, which means nothing to a reader and can hold a user name. */
function tidy(output: string, cwd: string): string {
  let plain = stripVTControlCharacters(output)
  for (const path of [pathToFileURL(cwd).href, cwd, cwd.replaceAll('\\', '/'), cwd.replaceAll('\\', '\\\\')])
    plain = plain.replaceAll(path, '<copy>')
  return plain.slice(-KEEP).trim()
}
