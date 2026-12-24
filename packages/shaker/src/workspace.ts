import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync, readdirSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { ShakeError, type Mutation, type ShakeConfig } from './types.ts'

export interface SourceFile { from: string; to: string }

/** True if `path` is `folder` or lies inside it. */
export function isInside(folder: string, path: string): boolean {
  const r = relative(folder, path)
  return r === '' || (r !== '..' && !r.startsWith(`..${sep}`) && !isAbsolute(r))
}

/**
 * Every file the copy will hold. Links are followed and become real files in
 * the copy, so nothing a test writes can reach back into the original.
 */
export function listFiles(config: ShakeConfig, target: string, configDir: string): SourceFile[] {
  const files = new Map<string, SourceFile>()
  const excluded = new Set(['.git', ...(config.exclude ?? [])].map((p) => p.replace(/\/+$/, '')))

  const walk = (from: string, to: string, ancestors: string[], filter: boolean) => {
    if (filter && excluded.has(to)) return
    const real = realpathSync(from)
    if (!statSync(real).isDirectory()) {
      files.set(to, { from: real, to })
      return
    }
    if (ancestors.includes(real)) return // a link that points back up the tree
    for (const name of readdirSync(real)) walk(join(real, name), to ? `${to}/${name}` : name, [...ancestors, real], filter)
  }

  walk(target, '', [], true)
  for (const { from, to } of config.include ?? []) {
    if (!isInside(resolve('/copy'), resolve('/copy', to))) throw new ShakeError(`include path leaves the copy: ${to}`)
    walk(resolve(configDir, from), to.replace(/\/+$/, ''), [], false)
  }
  return [...files.values()]
}

export function copyFiles(files: SourceFile[], copy: string): void {
  const made = new Set<string>()
  for (const { from, to } of files) {
    const path = join(copy, to)
    const folder = dirname(path)
    if (!made.has(folder)) {
      mkdirSync(folder, { recursive: true })
      made.add(folder)
    }
    copyFileSync(from, path)
  }
}

/** One hash over every original file, to prove afterwards that none changed. */
export function fingerprint(files: SourceFile[]): string {
  const hash = createHash('sha256')
  for (const { from, to } of files) hash.update(`${to}\0`).update(createHash('sha256').update(readFileSync(from)).digest())
  return hash.digest('hex')
}

/** Apply the edit to text. Accepts files with Windows line endings. */
export function mutateText(source: string, { id, file, find, replace }: Mutation): string {
  const eol = (s: string) => (source.includes('\r\n') ? s.replace(/\r?\n/g, '\r\n') : s)
  const parts = source.split(eol(find))
  if (parts.length !== 2)
    throw new ShakeError(`Mutation ${id} must match exactly one place in ${file}, but matches ${parts.length - 1}.`)
  return parts.join(eol(replace))
}

/** Put the bug in, run `body`, and take the bug out again whatever happens. */
export async function withMutation<T>(copy: string, mutation: Mutation, body: () => Promise<T>): Promise<T> {
  const path = resolve(copy, mutation.file)
  if (!isInside(copy, path)) throw new ShakeError(`Mutation ${mutation.id} points outside the target: ${mutation.file}`)
  const original = readFileSync(path)
  writeFileSync(path, mutateText(original.toString('utf8'), mutation))
  try {
    return await body()
  } finally {
    writeFileSync(path, original)
  }
}
