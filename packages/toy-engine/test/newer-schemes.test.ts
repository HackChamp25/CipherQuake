import { describe, expect, it } from 'vitest'
import {
  SeededRng, TOY_HINT, TOY_TOOL, bytesEqual, createToyHint, createToyHybrid, createToyTool, curveShare, encodeHinted,
  encodePoint, verifyWholeFile, createToySig,
} from '../src/index.ts'

describe('TOY-HYBRID', () => {
  it('both sides agree, and need both secrets', () => {
    const hybrid = createToyHybrid()
    const rng = new SeededRng('hybrid')
    for (let i = 0; i < 30; i++) {
      const { offer, secrets } = hybrid.start(rng)
      const { reply, key } = hybrid.answer(offer, rng)
      expect(bytesEqual(key, hybrid.finish(secrets, reply))).toBe(true)
      expect(bytesEqual(key, hybrid.finish({ ...secrets, curve: secrets.curve + 1 }, reply))).toBe(false)
    }
  })
  it('refuses the zero point and points off the curve', () => {
    expect(() => curveShare(5, null)).toThrow('zero')
    expect(() => curveShare(5, { x: 1, y: 1 })).toThrow('not on the curve')
    expect([...encodePoint(null)]).toEqual(new Array(8).fill(0))
  })
})

describe('TOY-TOOL', () => {
  it('signs up to the limit and refuses one byte more', () => {
    const tool = createToyTool()
    const rng = new SeededRng('tool')
    const { pk, sk } = createToySig().keygen(rng)
    const full = rng.read(TOY_TOOL.bufferBytes)
    const signature = tool.signFile(sk, full, rng)
    expect(tool.verifyFile(pk, full, signature)).toBe(true)
    expect(verifyWholeFile(pk, full, signature)).toBe(true)
    expect(() => tool.signFile(sk, new Uint8Array(TOY_TOOL.bufferBytes + 1), rng)).toThrow('too large')
  })
})

describe('TOY-HINT', () => {
  it('honest signatures verify, need their hints, and fail when changed', () => {
    const scheme = createToyHint()
    const rng = new SeededRng('hint')
    let withHints = 0
    for (let i = 0; i < 200; i++) {
      const { pk, sk } = scheme.keygen(rng)
      const s = scheme.sign(sk, `m${i}`, rng)
      expect(scheme.verify(pk, `m${i}`, s)).toBe(true)
      expect(scheme.verify(pk, 'other', s)).toBe(false)
      if (s.hints.length > 0) {
        withHints++
        expect(scheme.verify(pk, `m${i}`, { ...s, hints: s.hints.slice(1) })).toBe(false)
      }
      const extra = [...s.hints, 0].filter((h, at, all) => all.indexOf(h) === at).sort((a, b) => a - b)
      if (extra.length > s.hints.length) expect(scheme.verify(pk, `m${i}`, { ...s, hints: extra })).toBe(false)
    }
    expect(withHints).toBeGreaterThan(100)
  })
  it('allows one spelling only', () => {
    const scheme = createToyHint()
    const rng = new SeededRng('hint-order')
    const { pk, sk } = scheme.keygen(rng)
    let s = scheme.sign(sk, 'm', rng)
    while (s.hints.length < 2) s = scheme.sign(sk, 'm', rng)
    for (const hints of [[s.hints[0]!, ...s.hints], s.hints.toReversed(), [...s.hints, 64], new Array<number>(TOY_HINT.maxHints + 1).fill(0)]) {
      expect(scheme.verify(pk, 'm', { ...s, hints })).toBe(false)
      expect(bytesEqual(encodeHinted(s), encodeHinted({ ...s, hints }))).toBe(false)
    }
  })
})
