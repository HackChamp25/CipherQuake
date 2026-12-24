import { describe, expect, it } from 'vitest'
import {
  Meter, N, SeededRng, TOY_CURVE, TOY_KEM, TOY_SIG, addPoints, bytesEqual, createToyKem, createToySig,
  curveKeygen, curveSharedKey, decompose, generator, infinityNorm, inverse, isOnCurve, mod, mulPoly,
  multiplyPoint, readSeed, rejectionKey, solveMod, toHex, toMessageBit, toyOpen, toySeal, unpackMask,
} from '../src/index.ts'

const { q } = TOY_KEM

describe('ring', () => {
  it('negates what wraps around: x^(N-1) * x = -1', () => {
    const a = Array.from({ length: N }, (_, i) => (i === N - 1 ? 1 : 0))
    const x = Array.from({ length: N }, (_, i) => (i === 1 ? 1 : 0))
    expect(mulPoly(a, x, q)).toEqual([q - 1, ...Array<number>(N - 1).fill(0)])
  })
  it('solves linear systems and refuses singular or inconsistent ones', () => {
    expect(solveMod([[1, 2], [3, 4], [4, 6]], [5, 11, 16], 97)).toEqual([1, 2])
    expect(solveMod([[1, 2], [2, 4]], [5, 10], 97)).toBeNull()
    expect(solveMod([[1, 0], [0, 1], [1, 1]], [1, 1, 5], 97)).toBeNull()
    expect(mod(inverse(1234, q) * 1234, q)).toBe(1)
  })
})

describe('TOY-KEM', () => {
  const kem = createToyKem()
  it('round trips', () => {
    const rng = new SeededRng('kem')
    for (let i = 0; i < 300; i++) {
      const { pk, sk } = kem.keygen(rng)
      const { c, key } = kem.encaps(pk, rng)
      expect(bytesEqual(key, kem.decaps(sk, c))).toBe(true)
    }
  })
  it('rounds exactly like the textbook division for every possible coefficient', () => {
    for (let t = 0; t < q; t++) expect(toMessageBit(t, new Meter())).toBe(Math.floor((2 * t + 1664) / q) & 1)
  })
  it('implicitly rejects a change to any single coefficient', () => {
    const rng = new SeededRng('reject')
    const { pk, sk } = kem.keygen(rng)
    const { c } = kem.encaps(pk, rng)
    for (let i = 0; i < 3 * N; i++) {
      const bad = structuredClone(c)
      const p = [...bad.u, bad.v][Math.floor(i / N)]!
      p[i % N] = mod(p[i % N]! + 1, q)
      expect(toHex(kem.decaps(sk, bad))).toBe(toHex(rejectionKey(sk.z, bad)))
    }
  })
  it('refuses a random source that has run dry', () => {
    expect(() => readSeed({ read: () => new Uint8Array(0) }, 32)).toThrow()
  })
  it('sealed messages open only with the right key', () => {
    const key = new SeededRng('seal').read(32)
    expect(toyOpen(key, toySeal(key, 'needle steady'))).toBe('needle steady')
    expect(toyOpen(new SeededRng('other').read(32), toySeal(key, 'needle steady'))).toBeNull()
  })
})

describe('TOY-SIG', () => {
  const sig = createToySig()
  it('verifies honest signatures and rejects changed ones', () => {
    const rng = new SeededRng('sig')
    for (let i = 0; i < 100; i++) {
      const { pk, sk } = sig.keygen(rng)
      const s = sig.sign(sk, 'hello', rng)
      expect(sig.verify(pk, 'hello', s)).toBe(true)
      expect(sig.verify(pk, 'hullo', s)).toBe(false)
      expect(infinityNorm(s.z, TOY_SIG.q)).toBeLessThan(TOY_SIG.gamma1 - TOY_SIG.beta)
    }
  })
  it('decompose recombines for every residue', () => {
    for (let r = 0; r < TOY_SIG.q; r++) {
      const { high, low } = decompose(r)
      expect(mod(high * 2 * TOY_SIG.gamma2 + low, TOY_SIG.q)).toBe(r)
      expect(Math.abs(low)).toBeLessThanOrEqual(TOY_SIG.gamma2)
    }
  })
  it('unpacks masks across the full range', () => {
    expect(unpackMask(Uint8Array.of(0, 0, 0, 255, 255, 255))).toEqual([2048, 2048, -2047, -2047])
  })
})

describe('TOY-CURVE', () => {
  it('has the claimed prime order and agrees on shared keys', () => {
    expect(isOnCurve(generator)).toBe(true)
    // multiplyPoint reduces mod the order, so step past it by hand.
    expect(addPoints(multiplyPoint(TOY_CURVE.order - 1, generator), generator)).toBeNull()
    const rng = new SeededRng('curve')
    for (let i = 0; i < 50; i++) {
      const alice = curveKeygen(rng)
      const bob = curveKeygen(rng)
      expect(isOnCurve(alice.public)).toBe(true)
      expect(toHex(curveSharedKey(alice.secret, bob.public))).toBe(toHex(curveSharedKey(bob.secret, alice.public)))
    }
    expect(() => curveSharedKey(5, { x: 1, y: 1 })).toThrow()
  })
})
