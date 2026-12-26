import { Meter } from './meter.ts'
import {
  N, addPoly, addVec, dot, encodeVec, mod, mulMatVec, smallPoly, subPoly, transpose, uniformPoly,
  type Matrix, type Poly, type Vec,
} from './ring.ts'
import { bytesEqual, u32, xof, type ByteSource } from './rng.ts'

/**
 * TOY-KEM: a shrunken cousin of ML-KEM. NOT REAL SECURITY.
 *
 * Same skeleton as FIPS 203: a noisy lattice encryption scheme wrapped in the
 * Fujisaki-Okamoto transform with implicit rejection. Ring dimension 32 instead
 * of 256, a 4-byte message instead of 32, no NTT and no ciphertext compression.
 */
export const TOY_KEM = { name: 'TOY-KEM-32', q: 3329, k: 2, messageBytes: N / 8, seedBytes: 32 } as const
const { q, k } = TOY_KEM

export interface KemPublicKey { rho: Uint8Array; t: Vec }
export interface KemSecretKey { s: Vec; pk: KemPublicKey; pkHash: Uint8Array; z: Uint8Array }
export interface KemCiphertext { u: Vec; v: Poly }

/** The three places our exhibits break. Everything else is shared by both versions. */
export interface KemParts {
  readSeed(rng: ByteSource, length: number): Uint8Array
  toMessageBit(coefficient: number, meter: Meter): number
  ciphertextMatches(received: KemCiphertext, reencrypted: KemCiphertext): boolean
}

/** Keep reading until the buffer is genuinely full, and refuse to continue if it never is. */
export function readSeed(rng: ByteSource, length: number): Uint8Array {
  const seed = new Uint8Array(length)
  let filled = 0
  while (filled < length) {
    const chunk = rng.read(length - filled)
    if (chunk.length === 0) throw new Error('Random source returned no bytes')
    seed.set(chunk, filled)
    filled += chunk.length
  }
  return seed
}

/** Round coefficient/(q/2) to a bit without dividing. Exact for every input in [0, q). */
export function toMessageBit(coefficient: number, meter: Meter): number {
  const numerator = 2 * coefficient + 1664
  return meter.multiplyShift(numerator, 315, 20) & 1
}

export function ciphertextMatches(received: KemCiphertext, reencrypted: KemCiphertext): boolean {
  return bytesEqual(encodeCiphertext(received), encodeCiphertext(reencrypted))
}

export const correctKemParts: KemParts = { readSeed, toMessageBit, ciphertextMatches }

export const encodeCiphertext = (c: KemCiphertext): Uint8Array => encodeVec([...c.u, c.v])

const expandMatrix = (rho: Uint8Array): Matrix =>
  Array.from({ length: k }, (_, i) =>
    Array.from({ length: k }, (_, j) =>
      uniformPoly((block) => xof(3 * N, 'kem-A', rho, Uint8Array.of(i, j, block)), q)))

const smallVec = (seed: Uint8Array, label: string): Vec => {
  const bytes = xof((k * N) / 2, label, seed)
  return Array.from({ length: k }, (_, i) => smallPoly(bytes.subarray((i * N) / 2)))
}

/** Bit b of the message becomes 0 or (q+1)/2: as far apart as the ring allows. */
export const encodeMessage = (m: Uint8Array): Poly =>
  Array.from({ length: N }, (_, i) => ((m[i >> 3]! >> (i & 7)) & 1) * ((q + 1) / 2))

export function createToyKem(parts: KemParts = correctKemParts) {
  function encrypt(pk: KemPublicKey, m: Uint8Array, coins: Uint8Array): KemCiphertext {
    const A = expandMatrix(pk.rho)
    const r = smallVec(coins, 'kem-r')
    const e1 = smallVec(coins, 'kem-e1')
    const e2 = smallPoly(xof(N / 2, 'kem-e2', coins))
    const reduce = (p: Poly) => p.map((x) => mod(x, q))
    return {
      u: addVec(mulMatVec(transpose(A), r, q), e1, q),
      v: addPoly(addPoly(dot(pk.t, r, q), reduce(e2), q), encodeMessage(m), q),
    }
  }

  function decrypt(sk: KemSecretKey, c: KemCiphertext, meter: Meter): Uint8Array {
    const noisy = subPoly(c.v, dot(sk.s, c.u, q), q)
    const m = new Uint8Array(TOY_KEM.messageBytes)
    noisy.forEach((x, i) => { m[i >> 3]! |= parts.toMessageBit(x, meter) << (i & 7) })
    return m
  }

  /** Shared key and encryption coins, both derived from the message and public key. */
  const derive = (m: Uint8Array, pkHash: Uint8Array) => {
    const out = xof(64, 'kem-G', m, pkHash)
    return { key: out.subarray(0, 32), coins: out.subarray(32) }
  }

  return {
    keygen(rng: ByteSource): { pk: KemPublicKey; sk: KemSecretKey } {
      const seed = parts.readSeed(rng, TOY_KEM.seedBytes)
      const rho = xof(32, 'kem-rho', seed)
      const sigma = xof(32, 'kem-sigma', seed)
      const s = smallVec(sigma, 'kem-s')
      const e = smallVec(sigma, 'kem-e')
      const pk = { rho, t: addVec(mulMatVec(expandMatrix(rho), s, q), e, q) }
      const pkHash = xof(32, 'kem-H', rho, encodeVec(pk.t))
      return { pk, sk: { s, pk, pkHash, z: xof(32, 'kem-z', seed) } }
    },

    encaps(pk: KemPublicKey, rng: ByteSource): { c: KemCiphertext; key: Uint8Array } {
      const m = readSeed(rng, TOY_KEM.messageBytes)
      const { key, coins } = derive(m, xof(32, 'kem-H', pk.rho, encodeVec(pk.t)))
      return { c: encrypt(pk, m, coins), key }
    },

    decaps(sk: KemSecretKey, c: KemCiphertext, meter: Meter = new Meter()): Uint8Array {
      const m = decrypt(sk, c, meter)
      const { key, coins } = derive(m, sk.pkHash)
      const again = encrypt(sk.pk, m, coins)
      return parts.ciphertextMatches(c, again) ? key : rejectionKey(sk.z, c)
    },

    encrypt,
    decrypt,
    derive,
  }
}
export type ToyKem = ReturnType<typeof createToyKem>

/** What a tampered ciphertext should produce: a key nobody else can predict. */
export const rejectionKey = (z: Uint8Array, c: KemCiphertext): Uint8Array =>
  xof(32, 'kem-J', z, encodeCiphertext(c))

/** Toy authenticated message: XOR with a keystream plus a 16-byte tag. For demos only. */
export function toySeal(key: Uint8Array, text: string): Uint8Array {
  const plain = new TextEncoder().encode(text)
  const pad = xof(plain.length, 'seal-pad', key, u32(plain.length))
  const body = plain.map((b, i) => b ^ pad[i]!)
  return Uint8Array.of(...body, ...xof(16, 'seal-tag', key, body))
}

export function toyOpen(key: Uint8Array, sealed: Uint8Array): string | null {
  const body = sealed.subarray(0, -16)
  if (!bytesEqual(sealed.subarray(-16), xof(16, 'seal-tag', key, body))) return null
  const pad = xof(body.length, 'seal-pad', key, u32(body.length))
  return new TextDecoder().decode(body.map((b, i) => b ^ pad[i]!))
}
