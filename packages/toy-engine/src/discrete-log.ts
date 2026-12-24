import { TOY_CURVE, addPoints, generator, multiplyPoint, type Point } from './toy-curve.ts'

export interface DiscreteLog {
  secret: number
  /** Points stored in the lookup table. */
  tableSize: number
  /** Big strides taken before one landed on the table. */
  strides: number
}

const key = (P: Point): number => (P === null ? -1 : P.x * 2 ** 24 + P.y)

/**
 * Find n with n * G = target, by Shanks's baby-step giant-step method.
 *
 * An entirely classical algorithm. It needs about sqrt(order) steps: roughly
 * 4,096 here, and roughly 2^128 on a 256-bit curve, which is why it threatens
 * only toys. On real curves the threat is Shor's algorithm on a large quantum
 * computer. This function stands in for that machine.
 */
export function solveDiscreteLog(target: NonNullable<Point>): DiscreteLog {
  const tableSize = Math.ceil(Math.sqrt(TOY_CURVE.order))
  const table = new Map<number, number>()
  let point: Point = null
  for (let i = 0; i < tableSize; i++) {
    table.set(key(point), i)
    point = addPoints(point, generator)
  }
  const stride = multiplyPoint(TOY_CURVE.order - tableSize, generator) // -tableSize * G
  let at: Point = target
  for (let strides = 0; strides <= tableSize; strides++) {
    const i = table.get(key(at))
    if (i !== undefined) return { secret: strides * tableSize + i, tableSize, strides }
    at = addPoints(at, stride)
  }
  throw new Error('Not a multiple of the generator')
}
