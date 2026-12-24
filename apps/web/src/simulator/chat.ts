import {
  SeededRng, bytesEqual, createToyKem, curveKeygen, curveSharedKey, encodeCiphertext, encodeVec, solveDiscreteLog,
  toyOpen, toySeal, u32, xof, type DiscreteLog, type KemCiphertext, type KemPublicKey, type Point,
} from '@cipherquake/toy-engine'

export type Protection = 'curve' | 'hybrid'
export type Speaker = 'Alice' | 'Bob'
export interface Line { from: Speaker; text: string }
type PublicPoint = NonNullable<Point>

/**
 * Everything that crossed the wire, and nothing else. Eve's attack receives
 * only this, so the type itself guarantees she is not handed any secrets.
 */
export interface Tape {
  protection: Protection
  alicePoint: PublicPoint
  bobPoint: PublicPoint
  /** Hybrid only: Bob's lattice public key, and Alice's reply to it. */
  lattice: { bobKey: KemPublicKey; ciphertext: KemCiphertext } | null
  messages: { from: Speaker; sealed: Uint8Array }[]
}

const encodePoint = (P: PublicPoint): Uint8Array => Uint8Array.of(...u32(P.x), ...u32(P.y))

/**
 * The chat key. In hybrid mode both secrets go into one hash, together with
 * everything sent during the handshake, so missing either secret means
 * missing the key.
 */
function chatKey(tape: Omit<Tape, 'messages'>, curveSecret: Uint8Array, latticeSecret: Uint8Array | null): Uint8Array {
  const wire = [encodePoint(tape.alicePoint), encodePoint(tape.bobPoint)]
  if (!tape.lattice) return xof(32, 'chat-curve', curveSecret, ...wire)
  if (!latticeSecret) throw new Error('Hybrid mode needs both secrets')
  const { bobKey, ciphertext } = tape.lattice
  return xof(32, 'chat-hybrid', latticeSecret, curveSecret, ...wire, bobKey.rho, encodeVec(bobKey.t), encodeCiphertext(ciphertext))
}

/** A fresh key for each message, so no keystream is used twice. */
const messageKey = (key: Uint8Array, index: number) => xof(32, 'chat-message', key, u32(index))

/** Alice and Bob agree a key and chat. Returns what a wiretap would have seen. */
export function recordChat(protection: Protection, lines: Line[], seed: string): Tape {
  const rng = new SeededRng(`chat/${seed}`)
  const alice = curveKeygen(rng)
  const bob = curveKeygen(rng)
  const kem = createToyKem()
  const bobLattice = protection === 'hybrid' ? kem.keygen(rng) : null
  const reply = bobLattice && kem.encaps(bobLattice.pk, rng)

  const handshake = {
    protection,
    alicePoint: alice.public,
    bobPoint: bob.public,
    lattice: bobLattice && reply ? { bobKey: bobLattice.pk, ciphertext: reply.c } : null,
  }
  const aliceKey = chatKey(handshake, curveSharedKey(alice.secret, bob.public), reply?.key ?? null)
  const bobKey = chatKey(handshake, curveSharedKey(bob.secret, alice.public),
    bobLattice && reply ? kem.decaps(bobLattice.sk, reply.c) : null)
  if (!bytesEqual(aliceKey, bobKey)) throw new Error('Alice and Bob did not agree on a key')

  return { ...handshake, messages: lines.map((l, i) => ({ from: l.from, sealed: toySeal(messageKey(aliceKey, i), l.text) })) }
}

export interface Attack {
  discreteLog: DiscreteLog
  /** Eve's reading of each message, or null where it stayed sealed. */
  readings: (string | null)[]
}

/**
 * Eve, years later, with nothing but the tape. She breaks the curve for real,
 * then uses the curve secret in every way open to her.
 */
export function attackTape(tape: Tape): Attack {
  const discreteLog = solveDiscreteLog(tape.alicePoint)
  const curveSecret = curveSharedKey(discreteLog.secret, tape.bobPoint)
  const { lattice, ...handshake } = tape
  const guesses = lattice
    ? [
        // She lacks the lattice secret, so try leaving it blank, reusing the
        // curve secret in its place, or pretending the chat was not hybrid.
        chatKey(tape, curveSecret, new Uint8Array(32)),
        chatKey(tape, curveSecret, curveSecret),
        chatKey({ ...handshake, lattice: null }, curveSecret, null),
      ]
    : [chatKey(tape, curveSecret, null)]
  const readings = tape.messages.map((m, i) =>
    guesses.map((g) => toyOpen(messageKey(g, i), m.sealed)).find((text) => text !== null) ?? null)
  return { discreteLog, readings }
}
