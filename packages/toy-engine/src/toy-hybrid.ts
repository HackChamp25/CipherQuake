import { u32, xof, type ByteSource } from './rng.ts'
import { curveKeygen, isOnCurve, multiplyPoint, type Point } from './toy-curve.ts'
import { createToyKem, type KemCiphertext, type KemPublicKey, type KemSecretKey } from './toy-kem.ts'

/**
 * TOY-HYBRID: one handshake, two secrets. NOT REAL SECURITY.
 *
 * TOY-KEM and TOY-CURVE each contribute a secret, and one hash mixes them, as in
 * SSH's mlkem768x25519. The handshake is not signed, which SSH's is.
 */
export interface HybridParts {
  /** The curve's share of the key. Refuses a peer whose number cancels ours out. */
  curveShare(secret: number, theirs: Point): Uint8Array
}

/** On the wire a point is two numbers. All zeros stands for the zero point. */
export const encodePoint = (P: Point): Uint8Array => Uint8Array.of(...u32(P?.x ?? 0), ...u32(P?.y ?? 0))

export function curveShare(secret: number, theirs: Point): Uint8Array {
  if (!isOnCurve(theirs)) throw new Error('Point is not on the curve')
  const shared = multiplyPoint(secret, theirs)
  if (shared === null) throw new Error('The other side sent a zero')
  return encodePoint(shared)
}

export const correctHybridParts: HybridParts = { curveShare }

export interface HybridOffer { lattice: KemPublicKey; point: Point }
export interface HybridSecrets { lattice: KemSecretKey; curve: number }
export interface HybridReply { ciphertext: KemCiphertext; point: Point }

export const mixSecrets = (lattice: Uint8Array, curve: Uint8Array): Uint8Array => xof(32, 'hybrid', lattice, curve)

export function createToyHybrid(parts: HybridParts = correctHybridParts) {
  const kem = createToyKem()
  return {
    start(rng: ByteSource): { offer: HybridOffer; secrets: HybridSecrets } {
      const lattice = kem.keygen(rng)
      const curve = curveKeygen(rng)
      return { offer: { lattice: lattice.pk, point: curve.public }, secrets: { lattice: lattice.sk, curve: curve.secret } }
    },
    answer(offer: HybridOffer, rng: ByteSource): { reply: HybridReply; key: Uint8Array } {
      const curve = curveKeygen(rng)
      const { c, key } = kem.encaps(offer.lattice, rng)
      return { reply: { ciphertext: c, point: curve.public }, key: mixSecrets(key, parts.curveShare(curve.secret, offer.point)) }
    },
    finish(secrets: HybridSecrets, reply: HybridReply): Uint8Array {
      return mixSecrets(kem.decaps(secrets.lattice, reply.ciphertext), parts.curveShare(secrets.curve, reply.point))
    },
  }
}
