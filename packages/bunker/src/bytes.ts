export type Problem =
  | 'not-this-file' | 'damaged-address' | 'wrong-key-file' | 'cannot-unlock' | 'damaged-vault'
  | 'bad-files' | 'weak-passphrase' | 'cannot-drop'

/** Messages are written for the person using the vault. */
export class BunkerError extends Error {
  readonly problem: Problem
  constructor(problem: Problem, message: string) {
    super(message)
    this.name = 'BunkerError'
    this.problem = problem
  }
}

export const ascii = (text: string): Uint8Array => new TextEncoder().encode(text)

export function join(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) { out.set(p, at); at += p.length }
  return out
}

/** A big-endian unsigned integer. */
export function uint(value: number, size: 2 | 4 | 8): Uint8Array {
  const out = new Uint8Array(size)
  let rest = value
  for (let i = size - 1; i >= 0; i--) { out[i] = rest % 256; rest = Math.floor(rest / 256) }
  return out
}

/** L(x) in FORMAT.md: the length, then the bytes. Keeps joined fields unambiguous. */
export const framed = (x: Uint8Array): Uint8Array => join(uint(x.length, 4), x)

/** Not constant-time, so never use it where the timing could tell an attacker something secret. */
export function same(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false
  return true
}

export const random = (size: number): Uint8Array => crypto.getRandomValues(new Uint8Array(size))

/** Reads fields in order and refuses to run past the end. */
export class Reader {
  readonly #bytes: Uint8Array
  readonly #fail: () => BunkerError
  #at = 0
  constructor(bytes: Uint8Array, fail: () => BunkerError) {
    this.#bytes = bytes
    this.#fail = fail
  }
  get position(): number { return this.#at }
  take(size: number): Uint8Array {
    if (size > this.#bytes.length - this.#at) throw this.#fail()
    this.#at += size
    return this.#bytes.subarray(this.#at - size, this.#at)
  }
  uint(size: 1 | 2 | 4 | 8): number {
    const value = this.take(size).reduce((n, b) => n * 256 + b, 0)
    if (!Number.isSafeInteger(value)) throw this.#fail()
    return value
  }
  end(): void {
    if (this.#at !== this.#bytes.length) throw this.#fail()
  }
}
