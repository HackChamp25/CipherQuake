import { N, centered, mod, mulMatVec, scaleVec, subVec, type Vec } from './ring.ts'
import { bytesEqual, type ByteSource } from './rng.ts'
import {
  TOY_SIG, challengeHash, createToySig, decompose, expandSigMatrix, highBits, isEncodable, messageHash, publicHash,
  responseTooLarge, sampleChallenge, type SigPublicKey, type SigSecretKey, type Signature,
} from './toy-sig.ts'

/**
 * TOY-HINT: TOY-SIG with ML-DSA's compressed public key and hints. NOT REAL SECURITY.
 *
 * The public key drops the low bits of t. That sometimes pushes the verifier's
 * rounding off by one, so the signature lists the positions to correct: the hints.
 */
export const TOY_HINT = { name: 'TOY-HINT-32', droppedBits: 8, maxHints: 16 } as const
const { q, k, gamma2 } = TOY_SIG
const STEP = 2 ** TOY_HINT.droppedBits
/** How many values the high part can take. */
const HIGH_VALUES = (q - 1) / (2 * gamma2)

export interface HintedPublicKey {
  rho: Uint8Array
  /** t divided by 2^8 and rounded. */
  t1: Vec
  /** Hash of the full TOY-SIG key, carried along so both schemes sign the same way. */
  keyHash: Uint8Array
}
export interface HintedSignature extends Signature {
  /** Positions, 0 to 63, where the verifier must correct its rounding. */
  hints: number[]
}

export interface HintParts {
  /** Is this the one allowed way to write the list? */
  hintsInOrder(hints: number[]): boolean
}

/** Strictly increasing, so every set of positions has exactly one spelling. */
export function hintsInOrder(hints: number[]): boolean {
  return hints.every((h, i) => i === 0 || hints[i - 1]! < h)
}

export const correctHintParts: HintParts = { hintsInOrder }

export const compressKey = (pk: SigPublicKey): HintedPublicKey => ({
  rho: pk.rho,
  t1: pk.t.map((p) => p.map((x) => (x - centered(x, STEP)) / STEP)),
  keyHash: publicHash(pk),
})

/** What the verifier can compute without the dropped bits: close to right, not always exact. */
const roughCommitment = (pk: HintedPublicKey, sig: Signature): Vec => {
  const t = pk.t1.map((p) => p.map((x) => mod(x * STEP, q)))
  return subVec(mulMatVec(expandSigMatrix(pk.rho), sig.z, q), scaleVec(sampleChallenge(sig.challenge), t, q), q)
}

/** Every byte that travels: what a computer compares when it asks "have I seen this signature?" */
export const encodeHinted = (sig: HintedSignature): Uint8Array =>
  Uint8Array.of(...sig.challenge, ...sig.z.flat().flatMap((c) => [mod(c, 65536) & 255, mod(c, 65536) >> 8]), sig.hints.length, ...sig.hints)

export function createToyHint(parts: HintParts = correctHintParts) {
  const inner = createToySig()
  return {
    keygen(rng: ByteSource): { pk: HintedPublicKey; sk: SigSecretKey } {
      const { pk, sk } = inner.keygen(rng)
      return { pk: compressKey(pk), sk }
    },

    sign(sk: SigSecretKey, message: string, rng: ByteSource): HintedSignature {
      for (;;) {
        const sig = inner.sign(sk, message, rng)
        const exact = highBits(subVec(mulMatVec(expandSigMatrix(sk.pk.rho), sig.z, q), scaleVec(sampleChallenge(sig.challenge), sk.pk.t, q), q)).flat()
        const rough = highBits(roughCommitment(compressKey(sk.pk), sig)).flat()
        const hints = exact.flatMap((h, i) => (h === rough[i] ? [] : [i]))
        if (hints.length <= TOY_HINT.maxHints) return { challenge: sig.challenge, z: sig.z, hints }
      }
    },

    verify(pk: HintedPublicKey, message: string, sig: HintedSignature): boolean {
      if (!isEncodable(sig.z) || responseTooLarge(sig.z)) return false
      if (sig.hints.length > TOY_HINT.maxHints || sig.hints.some((h) => !Number.isInteger(h) || h < 0 || h >= k * N)) return false
      if (!parts.hintsInOrder(sig.hints)) return false
      const marked = new Set(sig.hints)
      const corrected = roughCommitment(pk, sig).map((p, row) => p.map((r, i) => {
        const { high, low } = decompose(r)
        return marked.has(row * N + i) ? mod(high + (low > 0 ? 1 : -1), HIGH_VALUES) : high
      }))
      return bytesEqual(sig.challenge, challengeHash(messageHash(pk.keyHash, message), corrected))
    },
  }
}
export type ToyHint = ReturnType<typeof createToyHint>
