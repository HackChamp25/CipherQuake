/**
 * A SIMULATED cycle counter.
 *
 * Browsers deliberately blunt their clocks and JavaScript cannot choose machine
 * instructions, so real division timing is not measurable here. Instead, code
 * under study reports its operations to a Meter, which charges invented costs.
 *
 * The cost model is made up, but its shape is realistic: on some CPUs a division
 * takes longer when the numerator is larger, while a multiplication does not vary.
 */
export const COST = { divideBase: 10, dividePerBit: 2, multiply: 3, shift: 1 } as const

export const bitLength = (n: number): number => 32 - Math.clz32(n)

export class Meter {
  cycles = 0
  /** Divisions whose numerator was secret: what a taint-tracking checker would flag. */
  secretDivisions = 0

  /** Integer division of a secret numerator by a public denominator. */
  divideSecret(numerator: number, denominator: number): number {
    this.secretDivisions++
    this.cycles += COST.divideBase + COST.dividePerBit * bitLength(numerator)
    return Math.floor(numerator / denominator)
  }

  /** Fixed-cost (a * b) >> shift. Exact for products below 2^53. */
  multiplyShift(a: number, b: number, shift: number): number {
    this.cycles += COST.multiply + COST.shift
    return Math.floor((a * b) / 2 ** shift)
  }
}
