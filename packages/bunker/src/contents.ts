import { BunkerError, join, Reader, uint } from './bytes.ts'

export interface StoredFile { name: string; bytes: Uint8Array }

export const MAX_BYTES = 256 * 1024 * 1024
export const MAX_FILES = 10_000

const encoder = new TextEncoder()
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })

function nameProblem(name: string): string | undefined {
  if (name === '' || name === '.' || name === '..') return 'has no usable name'
  // eslint-disable-next-line no-control-regex -- control characters are exactly what this rejects
  if (/[/\\\u0000-\u001f\u007f-\u009f]/.test(name)) return 'has a name with slashes or control characters'
  if (encoder.encode(name).length > 65535 || decoder.decode(encoder.encode(name)) !== name) return 'has a name that cannot be stored'
  return undefined
}

function check(files: StoredFile[], fail: (message: string) => BunkerError): void {
  if (files.length > MAX_FILES) throw fail(`A vault holds at most ${MAX_FILES.toLocaleString('en-GB')} files.`)
  const seen = new Set<string>()
  for (const { name } of files) {
    const problem = nameProblem(name)
    if (problem) throw fail(`“${name}” ${problem}.`)
    if (seen.has(name)) throw fail(`Two files are called “${name}”. Rename one of them.`)
    seen.add(name)
  }
}

export function pack(files: StoredFile[]): Uint8Array {
  if (files.length === 0) throw new BunkerError('bad-files', 'Choose at least one file.')
  check(files, (message) => new BunkerError('bad-files', message))
  const parts = files.flatMap(({ name, bytes }) => {
    const encoded = encoder.encode(name)
    return [uint(encoded.length, 2), encoded, uint(bytes.length, 8), bytes]
  })
  if (parts.reduce((n, p) => n + p.length, 4) > MAX_BYTES) throw new BunkerError('bad-files', 'A vault holds at most 256 MiB, file names included.')
  return join(uint(files.length, 4), ...parts)
}

/** The contents passed their check, but anyone with the address could have written them. */
export function unpack(bytes: Uint8Array): StoredFile[] {
  const fail = () => new BunkerError('damaged-vault', 'The vault opened, but its contents break the format rules. Nothing was extracted.')
  const r = new Reader(bytes, fail)
  const count = r.uint(4)
  if (count < 1 || count > MAX_FILES) throw fail()
  const files: StoredFile[] = []
  for (let i = 0; i < count; i++) {
    let name: string
    try { name = decoder.decode(r.take(r.uint(2))) } catch { throw fail() }
    files.push({ name, bytes: r.take(r.uint(8)) })
  }
  r.end()
  check(files, fail)
  return files
}
