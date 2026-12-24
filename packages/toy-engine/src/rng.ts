import { shake256 } from '@noble/hashes/sha3.js'

/**
 * A source of random bytes.
 *
 * Like a Unix read(), it may return FEWER bytes than you asked for. Checking
 * for that is the caller's job, and forgetting to is the Bad Dice exhibit.
 */
export interface ByteSource {
  read(length: number): Uint8Array
}

/**
 * Repeatable randomness for demos: SHAKE256(seed || counter).
 * Every demo in CipherQuake starts from a visible seed so it can be replayed.
 */
export class SeededRng implements ByteSource {
  readonly #seed: Uint8Array
  #counter = 0

  constructor(seed: string | number) {
    this.#seed = new TextEncoder().encode(`cipherquake/${seed}`)
  }

  read(length: number): Uint8Array {
    return shake256.create({ dkLen: length }).update(this.#seed).update(u32(this.#counter++)).digest()
  }

  /** Uniform float in [0, 1). For simulation noise only, never for keys. */
  float(): number {
    const b = this.read(4)
    return (b[0]! + b[1]! * 2 ** 8 + b[2]! * 2 ** 16 + b[3]! * 2 ** 24) / 2 ** 32
  }
}

export function u32(n: number): Uint8Array {
  return Uint8Array.of(n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255)
}

/** SHAKE256 over a list of byte strings. Callers prefix a domain label. */
export function xof(length: number, label: string, ...parts: Uint8Array[]): Uint8Array {
  const h = shake256.create({ dkLen: length }).update(new TextEncoder().encode(label))
  for (const p of parts) h.update(p)
  return h.digest()
}

export function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!
  return diff === 0
}

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}
