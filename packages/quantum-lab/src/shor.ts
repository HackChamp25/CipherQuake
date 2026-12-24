import { hadamard, inverseFourier, probabilities, sample, zeros, type Qubits, type Random } from './qubits.ts'
import { gcd, powMod } from './toy-rsa.ts'

export type Outcome = 'factored' | 'no-period' | 'odd-period' | 'dead-end'

export interface Attempt {
  base: number
  /** What the second register read. Reading it leaves the echo behind. */
  heard: number
  /** Odds of each input after that reading. Spikes are one period apart. */
  echo: Float64Array
  /** Odds of each reading after the Fourier transform. */
  spectrum: Float64Array
  reading: number
  /** Confirmed by ordinary arithmetic, or null if the reading did not reveal it. */
  period: number | null
  outcome: Outcome
  factors: [number, number] | null
}

export interface ShorRun {
  n: number
  inputQubits: number
  workQubits: number
  attempts: Attempt[]
  factors: [number, number]
}

const bitsFor = (n: number): number => 32 - Math.clz32(n - 1)

/**
 * Multiply the work register by `factor` modulo n, wherever one input qubit is 1.
 * A real machine builds this from many small gates. We apply it as one reversible step.
 */
function controlledMultiply(q: Qubits, inputQubits: number, control: number, factor: number, n: number): void {
  const inputs = 2 ** inputQubits
  const re = q.re.slice()
  const im = q.im.slice()
  for (let work = 0; work < n; work++) {
    const from = work * inputs
    const to = ((work * factor) % n) * inputs
    for (let x = 0; x < inputs; x++) {
      if (!(x & (1 << control))) continue
      re[to + x] = q.re[from + x]!
      im[to + x] = q.im[from + x]!
    }
  }
  q.re = re
  q.im = im
}

/** Find p/q close to reading / size with a small q. That q is the period, or a divisor of it. */
export function periodFrom(reading: number, size: number, base: number, n: number): number | null {
  let [a, b] = [reading, size]
  let [before, denominator] = [1, 0]
  while (b !== 0) {
    const whole = Math.floor(a / b)
    ;[a, b] = [b, a - whole * b]
    ;[before, denominator] = [denominator, whole * denominator + before]
    if (denominator >= n) return null
    if (denominator > 0 && powMod(base, denominator, n) === 1) return denominator
  }
  return null
}

function attempt(n: number, inputQubits: number, workQubits: number, random: Random): Attempt {
  let base: number
  do base = 2 + Math.floor(random() * (n - 3))
  while (gcd(base, n) !== 1) // Sharing a factor would be a lucky guess, not a quantum result.

  // The inputs, in every state at once.
  const inputs = 2 ** inputQubits
  const start = zeros(inputQubits)
  for (let i = 0; i < inputQubits; i++) hadamard(start, i)
  // Add a work register in the high bits, holding 1. From here the two registers entangle.
  const q = zeros(inputQubits + workQubits)
  q.re[0] = 0
  q.re.set(start.re, inputs)
  for (let i = 0; i < inputQubits; i++) controlledMultiply(q, inputQubits, i, powMod(base, 2 ** i, n), n)

  // Read the work register. Only inputs that agree with the reading survive.
  const all = probabilities(q)
  const workOdds = Float64Array.from({ length: 2 ** workQubits }, (_, w) => {
    let sum = 0
    for (let x = w * inputs; x < (w + 1) * inputs; x++) sum += all[x]!
    return sum
  })
  const heard = sample(workOdds, random)
  const scale = 1 / Math.sqrt(workOdds[heard]!)
  const from = heard * inputs
  const input: Qubits = {
    count: inputQubits,
    re: q.re.slice(from, from + inputs).map((v) => v * scale),
    im: q.im.slice(from, from + inputs).map((v) => v * scale),
  }
  const echo = probabilities(input)
  inverseFourier(input)
  const spectrum = probabilities(input)
  const reading = sample(spectrum, random)

  const found = { base, heard, echo, spectrum, reading, factors: null }
  const period = periodFrom(reading, inputs, base, n)
  if (period === null) return { ...found, period, outcome: 'no-period' }
  if (period % 2 !== 0) return { ...found, period, outcome: 'odd-period' }
  const half = powMod(base, period / 2, n)
  if (half === n - 1) return { ...found, period, outcome: 'dead-end' }
  const [p, other] = [gcd(half - 1, n), gcd(half + 1, n)]
  return { ...found, period, outcome: 'factored', factors: [Math.min(p, other), Math.max(p, other)] }
}

/** The largest number this lab accepts: 21 simulated qubits. */
export const LARGEST = 91

/**
 * Shor's algorithm on simulated, noiseless qubits. It needs an odd number that is
 * not a power of a prime, and tries fresh random bases until one works.
 */
export function shor(n: number, random: Random, onAttempt?: (attempt: Attempt, count: number) => void): ShorRun {
  if (!Number.isInteger(n) || n < 15 || n > LARGEST || n % 2 === 0) throw new Error(`Choose an odd number from 15 to ${LARGEST}`)
  const workQubits = bitsFor(n)
  const inputQubits = 2 * workQubits
  const attempts: Attempt[] = []
  while (attempts.length < 60) {
    const next = attempt(n, inputQubits, workQubits, random)
    attempts.push(next)
    onAttempt?.(next, attempts.length)
    if (next.factors) return { n, inputQubits, workQubits, attempts, factors: next.factors }
  }
  throw new Error('No luck in 60 tries. Is this number prime?')
}
