/** The sums behind the Workbench. Small numbers, done for real. */
export type Vector = readonly [number, number]
export type Basis = readonly [Vector, Vector]

export const mod = (a: number, n: number): number => ((a % n) + n) % n

/** The number that undoes multiplying by a on a clock with n hours, or null. */
export function inverseOf(a: number, n: number): number | null {
  for (let x = 1; x < n; x++) if (mod(a * x, n) === 1) return x
  return null
}

const dot = (u: Vector, v: Vector) => u[0] * v[0] + u[1] * v[1]
export const lengthOf = (v: Vector): number => Math.hypot(v[0], v[1])

/** One step of Gauss's reduction: put the shorter arrow first, or shorten the longer one. Null when finished. */
export function reduceStep([u, v]: Basis): { basis: Basis; did: string } | null {
  if (dot(v, v) < dot(u, u)) return { basis: [v, u], did: 'Swapped the arrows, so the shorter one comes first.' }
  const times = Math.round(dot(u, v) / dot(u, u))
  // At exactly one half, rounding may offer a move that gains nothing. Stop instead of going round in circles.
  const shorter: Vector = [v[0] - times * u[0], v[1] - times * u[1]]
  if (dot(shorter, shorter) >= dot(v, v)) return null
  return { basis: [u, shorter], did: `Took ${Math.abs(times)} × the short arrow ${times > 0 ? 'away from' : 'onto'} the long one.` }
}

/** Simple fractions that come ever closer to top / bottom. */
export function convergents(top: number, bottom: number): { top: number; bottom: number }[] {
  const out: { top: number; bottom: number }[] = []
  let [a, b, h0, h1, k0, k1] = [top, bottom, 0, 1, 1, 0]
  while (b !== 0) {
    const whole = Math.floor(a / b)
    ;[a, b] = [b, a - whole * b]
    ;[h0, h1] = [h1, whole * h1 + h0]
    ;[k0, k1] = [k1, whole * k1 + k0]
    out.push({ top: h1, bottom: k1 })
  }
  return out
}

/** Repeatable randomness for demonstrations (mulberry32). Never for keys. */
export function dice(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}

/**
 * A secret 1 takes one cycle longer than a secret 0, under noise of about 10 cycles.
 * How often does comparing two averages tell them apart?
 */
export function timingWins(samples: number, trials = 100): number {
  const roll = dice(samples)
  const noise = () => 10 * Math.sqrt(-2 * Math.log(1 - roll())) * Math.cos(2 * Math.PI * roll())
  let wins = 0
  for (let t = 0; t < trials; t++) {
    let difference = 0
    for (let i = 0; i < samples; i++) difference += 1 + noise() - noise()
    if (difference > 0) wins++
  }
  return wins / trials
}

/** Share of bits that decrypt wrongly in a toy lattice scheme with noise from -size to size. */
export function wrongBits(size: number, trials = 2000): number {
  const [q, n] = [3329, 32]
  const roll = dice(size + 1)
  const small = () => Math.floor(roll() * (2 * size + 1)) - size
  let wrong = 0
  for (let t = 0; t < trials; t++) {
    let error = small()
    for (let i = 0; i < 2 * n; i++) error += small() * small()
    const bit = t & 1
    const noisy = mod(bit * ((q + 1) / 2) + error, q)
    if (Number(noisy > q / 4 && noisy < (3 * q) / 4) !== bit) wrong++
  }
  return wrong / trials
}
