/**
 * A state-vector simulator: it stores one complex amplitude for every possible
 * reading of the qubits, so memory doubles with each qubit added.
 */
export interface Qubits {
  count: number
  re: Float64Array
  im: Float64Array
}

/** A source of uniform numbers in [0, 1). */
export type Random = () => number

/** Two 64-bit numbers for each of the 2^count amplitudes. */
export const memoryNeeded = (count: number): number => 16 * 2 ** count

/** All qubits start as 0. */
export function zeros(count: number): Qubits {
  const q = { count, re: new Float64Array(2 ** count), im: new Float64Array(2 ** count) }
  q.re[0] = 1
  return q
}

/** The Hadamard gate: turns a definite 0 or 1 into an even mix of both. */
export function hadamard({ re, im }: Qubits, target: number): void {
  const step = 1 << target
  for (let block = 0; block < re.length; block += 2 * step) {
    for (let i = block; i < block + step; i++) {
      const j = i + step
      const [ar, ai, br, bi] = [re[i]!, im[i]!, re[j]!, im[j]!]
      re[i] = (ar + br) * Math.SQRT1_2
      im[i] = (ai + bi) * Math.SQRT1_2
      re[j] = (ar - br) * Math.SQRT1_2
      im[j] = (ai - bi) * Math.SQRT1_2
    }
  }
}

/** Turn the amplitude by `angle` wherever both qubits are 1. */
export function controlledPhase({ re, im }: Qubits, a: number, b: number, angle: number): void {
  const mask = (1 << a) | (1 << b)
  const [c, s] = [Math.cos(angle), Math.sin(angle)]
  for (let i = 0; i < re.length; i++) {
    if ((i & mask) !== mask) continue
    const [r, m] = [re[i]!, im[i]!]
    re[i] = r * c - m * s
    im[i] = r * s + m * c
  }
}

export function swap({ re, im }: Qubits, a: number, b: number): void {
  for (let i = 0; i < re.length; i++) {
    if (!(i & (1 << a)) || i & (1 << b)) continue
    const j = i ^ (1 << a) ^ (1 << b)
    ;[re[i], re[j]] = [re[j]!, re[i]!]
    ;[im[i], im[j]] = [im[j]!, im[i]!]
  }
}

/** The inverse quantum Fourier transform, built from the three gates above. */
export function inverseFourier(q: Qubits): void {
  for (let i = 0; i < q.count >> 1; i++) swap(q, i, q.count - 1 - i)
  for (let j = 0; j < q.count; j++) {
    for (let k = 0; k < j; k++) controlledPhase(q, k, j, -Math.PI / 2 ** (j - k))
    hadamard(q, j)
  }
}

export const probabilities = ({ re, im }: Qubits): Float64Array => re.map((r, i) => r * r + im[i]! * im[i]!)

/** Pick one reading, with the odds the amplitudes give it. */
export function sample(odds: Float64Array, random: Random): number {
  let left = random() * odds.reduce((a, b) => a + b, 0)
  let last = 0
  for (let i = 0; i < odds.length; i++) {
    if (odds[i]! <= 0) continue
    last = i
    left -= odds[i]!
    if (left < 0) return i
  }
  return last
}
