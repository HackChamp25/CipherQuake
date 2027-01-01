import { describe, expect, it } from 'vitest'
import { convergents, inverseOf, lengthOf, reduceStep, timingWins, wrongBits, type Basis } from './maths.ts'

it('finds inverses exactly when the numbers share no factor', () => {
  expect(inverseOf(3, 26)).toBe(9)
  expect(inverseOf(13, 26)).toBeNull()
  for (let a = 1; a < 29; a++) expect((a * inverseOf(a, 29)!) % 29).toBe(1)
})

describe('lattice reduction', () => {
  const starts: Basis[] = [[[8, 6], [5, 5]], [[7, 9], [9, 13]], [[1, 0], [0, 1]], [[2, 0], [1, 9]], [[2, 0], [-1, 9]]]
  it.each(starts)('finishes, keeps the area and finds the shortest arrow: %j %j', (...start) => {
    let basis = start as unknown as Basis
    const area = ([u, v]: Basis) => Math.abs(u[0] * v[1] - u[1] * v[0])
    const before = area(basis)
    let steps = 0
    for (let next = reduceStep(basis); next; next = reduceStep(basis)) {
      basis = next.basis
      expect(area(basis)).toBe(before)
      expect(++steps).toBeLessThan(20)
    }
    // Compare with every small combination of the original arrows.
    const [u, v] = start as unknown as Basis
    let shortest = Infinity
    for (let i = -20; i <= 20; i++) for (let j = -20; j <= 20; j++)
      if (i || j) shortest = Math.min(shortest, Math.hypot(i * u[0] + j * v[0], i * u[1] + j * v[1]))
    expect(lengthOf(basis[0])).toBeCloseTo(shortest)
  })
})

it('finds a period hidden in a reading', () => {
  expect(convergents(341, 1024).map((f) => f.bottom)).toContain(3)
  expect(convergents(5, 8).at(-1)).toEqual({ top: 5, bottom: 8 })
})

it('averaging beats noise, and too much noise breaks decryption', () => {
  expect(timingWins(1)).toBeLessThan(0.75)
  expect(timingWins(4096)).toBeGreaterThan(0.97)
  expect(wrongBits(0)).toBe(0)
  expect(wrongBits(2)).toBe(0)
  expect(wrongBits(20)).toBeGreaterThan(0.1)
})
