import { expect, it } from 'vitest'
import { SeededRng, TOY_CURVE, curveKeygen, generator, multiplyPoint, solveDiscreteLog } from '../src/index.ts'

it('recovers random secrets exactly, in about sqrt(order) steps', () => {
  const rng = new SeededRng('dlog')
  for (let i = 0; i < 60; i++) {
    const { secret, public: point } = curveKeygen(rng)
    const found = solveDiscreteLog(point)
    expect(found.secret).toBe(secret)
    expect(found.tableSize + found.strides).toBeLessThanOrEqual(2 * Math.ceil(Math.sqrt(TOY_CURVE.order)) + 1)
  }
})

it('handles the edges of the group', () => {
  for (const secret of [1, 2, 4096, 4097, 4098, TOY_CURVE.order - 1])
    expect(solveDiscreteLog(multiplyPoint(secret, generator)!).secret).toBe(secret)
})
