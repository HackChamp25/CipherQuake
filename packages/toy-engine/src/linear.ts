import { mod } from './ring.ts'

/** a^(-1) mod prime q. */
export function inverse(a: number, q: number): number {
  let [r0, r1, t0, t1] = [q, mod(a, q), 0, 1]
  while (r1 !== 0) {
    const quotient = Math.floor(r0 / r1)
    ;[r0, r1] = [r1, r0 - quotient * r1]
    ;[t0, t1] = [t1, t0 - quotient * t1]
  }
  return mod(t0, q)
}

/**
 * Solve M x = b mod q by Gaussian elimination.
 * Returns null when the equations are inconsistent or do not pin down x.
 */
export function solveMod(rows: number[][], rhs: number[], q: number): number[] | null {
  const width = rows[0]?.length ?? 0
  const m = rows.map((row, i) => [...row.map((x) => mod(x, q)), mod(rhs[i]!, q)])
  for (let col = 0; col < width; col++) {
    const pivot = m.findIndex((row, i) => i >= col && row[col] !== 0)
    if (pivot < 0) return null
    ;[m[col], m[pivot]] = [m[pivot]!, m[col]!]
    const inv = inverse(m[col]![col]!, q)
    m[col] = m[col]!.map((x) => (x * inv) % q)
    for (let i = 0; i < m.length; i++) {
      const factor = m[i]![col]!
      if (i === col || factor === 0) continue
      m[i] = m[i]!.map((x, j) => mod(x - factor * m[col]![j]!, q))
    }
  }
  if (m.slice(width).some((row) => row[width] !== 0)) return null
  return m.slice(0, width).map((row) => row[width]!)
}
