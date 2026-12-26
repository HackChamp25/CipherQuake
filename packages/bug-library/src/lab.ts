import {
  Meter, N, type SeededRng, TOY_KEM, centered, correctHintParts, correctHybridParts, correctKemParts, correctSigParts, correctToolParts, createToyKem, mod, monomial,
  toyOpen, toySeal, zeroPoly, type KemCiphertext, type KemPublicKey, type KemSecretKey, type Poly, type Vec,
} from '@cipherquake/toy-engine'
import type { BugEntry, Cell, Subject, Variant } from './types.ts'

export const correctSubject: Subject = {
  kem: correctKemParts, sig: correctSigParts, hybrid: correctHybridParts, tool: correctToolParts, hint: correctHintParts,
}

export const subjectFor = (bug: BugEntry, variant: Variant): Subject =>
  variant === 'correct' ? correctSubject : bug.mutation.apply(correctSubject)

/** Mark an attacker's guesses against the truth. The attacker never sees this comparison. */
export const markCells = (truth: number[], guess: (number | null)[]): Cell[] =>
  truth.map((t, i) => {
    const g = guess[i] ?? null
    return g === null ? { value: '?', state: 'unknown' } : { value: String(g), state: g === t ? 'right' : 'wrong' }
  })

export const countRight = (cells: Cell[]): number => cells.filter((c) => c.state === 'right').length

/** Find a secret coefficient in {-2..2} using only answers to "is it at most h?". */
export function searchSmall(isAtMost: (h: number) => boolean): number {
  let [low, high] = [-2, 2]
  while (low < high) {
    const h = Math.floor((low + high) / 2)
    if (isAtMost(h)) high = h
    else low = h + 1
  }
  return low
}

/**
 * Ciphertext that makes decryption see (target - scale * s[row][i]) at position i
 * and small values everywhere else. No honest sender would produce it.
 */
export function probe(scale: number, row: number, i: number, target: number): KemCiphertext {
  return {
    u: Array.from({ length: TOY_KEM.k }, (_, r) => (r === row ? monomial(scale, 0) : zeroPoly())),
    v: monomial(mod(target, TOY_KEM.q), i),
  }
}

export interface Recording { ciphertext: KemCiphertext; sealed: Uint8Array; text: string }

/** An honest message, encrypted to the victim, that the attacker recorded earlier. */
export function recordMessage(pk: KemPublicKey, rng: SeededRng, text: string): Recording {
  const { c, key } = createToyKem().encaps(pk, rng)
  return { ciphertext: c, sealed: toySeal(key, text), text }
}

/** Try to read a recording using a guessed secret vector and public information only. */
export function readRecording(recording: Recording, pk: KemPublicKey, pkHash: Uint8Array, guess: Vec): string | null {
  const kem = createToyKem()
  const m = kem.decrypt({ s: guess, pk, pkHash, z: new Uint8Array(32) }, recording.ciphertext, new Meter())
  return toyOpen(kem.derive(m, pkHash).key, recording.sealed)
}

export const flatSecret = (sk: KemSecretKey): number[] => sk.s.flat().map((x) => centered(x, TOY_KEM.q))
export const unflatten = (flat: number[]): Vec =>
  Array.from({ length: flat.length / N }, (_, i): Poly => flat.slice(i * N, (i + 1) * N))

export const plural = (n: number, one: string, many = `${one}s`): string =>
  `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`

export const pass = (detail: string) => ({ passed: true, detail })
export const fail = (detail: string) => ({ passed: false, detail })
