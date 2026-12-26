import {
  N, addPoly, addVec, centered, encodeVec, infinityNorm, mod, mulMatVec, scaleVec, smallPoly, subVec,
  uniformPoly, zeroPoly, type Matrix, type Poly, type Vec,
} from './ring.ts'
import { bytesEqual, xof, type ByteSource } from './rng.ts'
import { readSeed } from './toy-kem.ts'

/**
 * TOY-SIG: a shrunken cousin of ML-DSA. NOT REAL SECURITY.
 *
 * Fiat-Shamir with aborts, as in FIPS 204, minus key compression and hints:
 * the public key carries all of t, so there is nothing to hint about.
 */
export const TOY_SIG = {
  name: 'TOY-SIG-32',
  q: 40961,
  k: 2,
  l: 2,
  tau: 6,
  /** Largest coefficient of challenge * secret: tau * 2. */
  beta: 12,
  gamma1Exponent: 11,
  gamma1: 2 ** 11,
  gamma2: 2 ** 11,
  challengeBytes: 16,
  /** Bytes needed for one mask polynomial: 12 bits per coefficient. */
  maskBytes: (N * 12) / 8,
} as const
const { q, k, l, tau, beta, gamma1, gamma2 } = TOY_SIG

export interface SigPublicKey { rho: Uint8Array; t: Vec }
export interface SigSecretKey { s1: Vec; s2: Vec; K: Uint8Array; pk: SigPublicKey }
/** z holds signed coefficients, not residues mod q. */
export interface Signature { challenge: Uint8Array; z: Vec }

/** The two places our exhibits break. */
export interface SigParts {
  /** Turn 48 random bytes into N secret mask coefficients. */
  unpackMask(bytes: Uint8Array): Poly
  /** Verifier's check that the response z is not suspiciously large. */
  responseTooLarge(z: Vec): boolean
}

/** Three bytes hold two 12-bit values. Each one is used before the next is read. */
export function unpackMask(bytes: Uint8Array): Poly {
  const y: Poly = []
  for (let i = 0; i < bytes.length; i += 3) {
    let t = bytes[i]! | ((bytes[i + 1]! & 15) << 8)
    y.push(gamma1 - t)
    t = (bytes[i + 1]! >> 4) | (bytes[i + 2]! << 4)
    y.push(gamma1 - t)
  }
  return y
}

export function responseTooLarge(z: Vec): boolean {
  return infinityNorm(z, q) >= (1 << TOY_SIG.gamma1Exponent) - beta
}

export const correctSigParts: SigParts = { unpackMask, responseTooLarge }

export const expandSigMatrix = (rho: Uint8Array): Matrix =>
  Array.from({ length: k }, (_, i) =>
    Array.from({ length: l }, (_, j) =>
      uniformPoly((block) => xof(3 * N, 'sig-A', rho, Uint8Array.of(i, j, block)), q)))

/** Split r into high part (which gets hashed) and low part (which must stay small). */
export function decompose(r: number): { high: number; low: number } {
  const value = mod(r, q)
  const low = centered(value, 2 * gamma2)
  if (value - low === q - 1) return { high: 0, low: low - 1 }
  return { high: (value - low) / (2 * gamma2), low }
}

export const highBits = (v: Vec): Vec => v.map((p) => p.map((c) => decompose(c).high))
const lowNorm = (v: Vec): number => Math.max(...v.flat().map((c) => Math.abs(decompose(c).low)))

/** A sparse challenge: tau coefficients of +1 or -1, the rest zero. */
export function sampleChallenge(seed: Uint8Array): Poly {
  const c = zeroPoly()
  const stream = xof(256, 'sig-ball', seed)
  let at = 0
  for (let i = N - tau; i < N; i++) {
    let j = stream[at++]! & (N - 1)
    while (j > i) j = stream[at++]! & (N - 1)
    c[i] = c[j]!
    c[j] = stream[at++]! & 1 ? -1 : 1
  }
  return c
}

export const publicHash = (pk: SigPublicKey) => xof(32, 'sig-tr', pk.rho, encodeVec(pk.t))
/** The public key goes in as its hash, so a verifier can carry just that. */
export const messageHash = (keyHash: Uint8Array, message: string) =>
  xof(32, 'sig-mu', keyHash, new TextEncoder().encode(message))
export const challengeHash = (mu: Uint8Array, w1: Vec) =>
  xof(TOY_SIG.challengeBytes, 'sig-c', mu, encodeVec(w1))

export interface SignOptions {
  /**
   * Extra acceptance rule for candidate responses. An honest signer leaves this
   * alone. The dead-check exhibit uses it to play a key holder who breaks the rules.
   */
  acceptResponse?: (z: Vec) => boolean
}

export function createToySig(parts: SigParts = correctSigParts) {
  return {
    keygen(rng: ByteSource): { pk: SigPublicKey; sk: SigSecretKey } {
      const seed = readSeed(rng, 32)
      const rho = xof(32, 'sig-rho', seed)
      const small = xof(((k + l) * N) / 2, 'sig-s', seed)
      const polys = Array.from({ length: k + l }, (_, i) => smallPoly(small.subarray((i * N) / 2)))
      const s1 = polys.slice(0, l)
      const s2 = polys.slice(l)
      const pk = { rho, t: addVec(mulMatVec(expandSigMatrix(rho), s1, q), s2, q) }
      return { pk, sk: { s1, s2, K: xof(32, 'sig-K', seed), pk } }
    },

    sign(sk: SigSecretKey, message: string, rng: ByteSource, options: SignOptions = {}): Signature & { attempts: number } {
      const accept = options.acceptResponse ?? ((z: Vec) => infinityNorm(z, q) < gamma1 - beta)
      const A = expandSigMatrix(sk.pk.rho)
      const mu = messageHash(publicHash(sk.pk), message)
      const maskSeed = xof(32, 'sig-mask-seed', sk.K, readSeed(rng, 32), mu)
      for (let attempts = 1; attempts <= 10_000; attempts++) {
        const y = Array.from({ length: l }, (_, i) =>
          parts.unpackMask(xof(TOY_SIG.maskBytes, 'sig-y', maskSeed, Uint8Array.of(attempts & 255, attempts >> 8, i))))
        const w = mulMatVec(A, y, q)
        const challenge = challengeHash(mu, highBits(w))
        const c = sampleChallenge(challenge)
        const z = addVec(y, scaleVec(c, sk.s1, q), q).map((p) => p.map((x) => centered(x, q)))
        // Abort and retry whenever z or the low bits could give away the secret.
        if (!accept(z)) continue
        if (lowNorm(subVec(w, scaleVec(c, sk.s2, q), q)) >= gamma2 - beta) continue
        return { challenge, z, attempts }
      }
      throw new Error('Signing did not converge')
    },

    verify(pk: SigPublicKey, message: string, sig: Signature): boolean {
      if (!isEncodable(sig.z)) return false
      if (parts.responseTooLarge(sig.z)) return false
      const c = sampleChallenge(sig.challenge)
      const w = subVec(mulMatVec(expandSigMatrix(pk.rho), sig.z, q), scaleVec(c, pk.t, q), q)
      return bytesEqual(sig.challenge, challengeHash(messageHash(publicHash(pk), message), highBits(w)))
    },
  }
}
export type ToySig = ReturnType<typeof createToySig>

/** 12 bits per coefficient can only express values in (-gamma1, gamma1]. */
export const isEncodable = (z: Vec): boolean =>
  z.length === l && z.every((p) => p.length === N && p.every((c) => c > -gamma1 && c <= gamma1))

/** z = y + c*s1, so knowing y is as good as knowing the key. Exposed for tests. */
export const maskFromSignature = (sig: Signature, s1: Vec): Vec => {
  const cs = scaleVec(sampleChallenge(sig.challenge), s1, q)
  return sig.z.map((p, i) => addPoly(p, cs[i]!.map((x) => -x), q).map((x) => centered(x, q)))
}
