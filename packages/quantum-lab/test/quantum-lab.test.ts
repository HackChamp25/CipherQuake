import { describe, expect, it } from 'vitest'
import {
  controlledPhase, gcd, hadamard, inverseFourier, memoryNeeded, periodFrom, powMod, probabilities, sample, shor, swap,
  TOY_RSA_KEYS, toyRsaDecrypt, toyRsaEncrypt, zeros, type Qubits,
} from '../src/index.ts'

/** A small repeatable generator (mulberry32), so failures can be replayed. */
const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
}
const total = (odds: Float64Array) => odds.reduce((a, b) => a + b, 0)
const orderOf = (a: number, n: number) => { let r = 1; while (powMod(a, r, n) !== 1) r++; return r }
const randomState = (count: number, random: () => number): Qubits => {
  const q = zeros(count)
  for (let i = 0; i < q.re.length; i++) { q.re[i] = random() - 0.5; q.im[i] = random() - 0.5 }
  const scale = 1 / Math.sqrt(total(probabilities(q)))
  return { count, re: q.re.map((v) => v * scale), im: q.im.map((v) => v * scale) }
}

describe('qubits', () => {
  it('Hadamard makes an even mix and undoes itself', () => {
    const q = zeros(3)
    for (const i of [0, 1, 2]) hadamard(q, i)
    for (const p of probabilities(q)) expect(p).toBeCloseTo(1 / 8, 12)
    for (const i of [0, 1, 2]) hadamard(q, i)
    expect(q.re[0]).toBeCloseTo(1, 12)
  })

  it('the inverse Fourier transform matches its textbook formula', () => {
    const q = randomState(6, seeded(1))
    const { re, im } = { re: q.re.slice(), im: q.im.slice() }
    inverseFourier(q)
    for (let y = 0; y < 64; y++) {
      let [r, m] = [0, 0]
      for (let x = 0; x < 64; x++) {
        const angle = (-2 * Math.PI * x * y) / 64
        r += re[x]! * Math.cos(angle) - im[x]! * Math.sin(angle)
        m += re[x]! * Math.sin(angle) + im[x]! * Math.cos(angle)
      }
      expect(q.re[y]).toBeCloseTo(r / 8, 10)
      expect(q.im[y]).toBeCloseTo(m / 8, 10)
    }
  })

  it('gates never create or lose probability', () => {
    const q = randomState(8, seeded(2))
    hadamard(q, 3); controlledPhase(q, 1, 6, 0.7); swap(q, 0, 7); inverseFourier(q)
    expect(total(probabilities(q))).toBeCloseTo(1, 10)
  })

  it('samples with the right odds', () => {
    const random = seeded(3)
    const counts = [0, 0, 0]
    for (let i = 0; i < 20_000; i++) counts[sample(Float64Array.of(0.5, 0, 0.5), random)]!++
    expect(counts[1]).toBe(0)
    expect(Math.abs(counts[0]! - 10_000)).toBeLessThan(500)
  })

  it('memory doubles with each qubit', () => {
    expect(memoryNeeded(21)).toBe(32 * 2 ** 20)
    expect(memoryNeeded(50)).toBe(16 * 2 ** 50)
  })
})

describe('Shor', () => {
  it('factors every number the lab offers, and the factors open TOY-RSA', () => {
    for (const key of TOY_RSA_KEYS) {
      const run = shor(key.n, seeded(key.n))
      expect(run.factors[0]).toBeGreaterThan(1)
      expect(run.factors[0] * run.factors[1]).toBe(key.n)
      for (let m = 0; m < key.n; m++) expect(toyRsaDecrypt(key, run.factors, toyRsaEncrypt(key, m))).toBe(m)
    }
  })

  it('shows a real echo: spikes exactly one period apart, on inputs that match what was heard', () => {
    for (let seed = 0; seed < 12; seed++) {
      for (const a of shor(21, seeded(seed)).attempts) {
        const spikes = [...a.echo.keys()].filter((x) => a.echo[x]! > 1e-9)
        const order = orderOf(a.base, 21)
        expect(new Set(spikes.slice(1).map((x, i) => x - spikes[i]!))).toEqual(new Set([order]))
        for (const x of spikes.slice(0, 5)) expect(powMod(a.base, x, 21)).toBe(a.heard)
        expect(total(a.echo)).toBeCloseTo(1, 9)
        expect(total(a.spectrum)).toBeCloseTo(1, 9)
      }
    }
  })

  it('puts the peaks at multiples of size / period', () => {
    const last = shor(33, seeded(5)).attempts.at(-1)!
    const size = last.spectrum.length
    const order = orderOf(last.base, 33)
    const near = [...last.spectrum].reduce((sum, p, y) => {
      const nearest = (Math.round((y * order) / size) * size) / order
      return Math.abs(y - nearest) <= 2 ? sum + p : sum
    }, 0)
    expect(near).toBeGreaterThan(0.85)
  })

  it('never reports a wrong period, and records failed attempts honestly', () => {
    const outcomes = new Set<string>()
    for (let seed = 0; seed < 60; seed++) {
      const run = shor(21, seeded(seed))
      run.attempts.forEach((a, i) => {
        outcomes.add(a.outcome)
        expect(a.outcome === 'factored').toBe(i === run.attempts.length - 1)
        if (a.period !== null) expect(a.period).toBe(orderOf(a.base, 21))
        if (a.outcome === 'odd-period') expect(a.period! % 2).toBe(1)
        if (a.outcome === 'dead-end') expect(powMod(a.base, a.period! / 2, 21)).toBe(20)
      })
    }
    expect(outcomes).toEqual(new Set(['factored', 'no-period', 'odd-period', 'dead-end']))
  })

  it('reads the period from a measurement', () => {
    expect(periodFrom(0, 256, 7, 15)).toBeNull()
    expect(periodFrom(64, 256, 7, 15)).toBe(4)
    expect(periodFrom(128, 256, 7, 15)).toBeNull() // 1/2 hides the period 4
  })

  it('refuses numbers outside the lab', () => {
    for (const n of [9, 16, 93, 3233, 15.5]) expect(() => shor(n, seeded(1))).toThrow()
    expect(gcd(91, 21)).toBe(7)
  })
})
