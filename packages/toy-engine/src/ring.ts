/**
 * Arithmetic in Z_q[x] / (x^N + 1), the ring behind both toy lattice schemes.
 *
 * Schoolbook multiplication, no NTT: with N = 32 it is fast enough, and you can
 * check it by hand. Real ML-KEM and ML-DSA use N = 256.
 */
export const N = 32

export type Poly = number[]
export type Vec = Poly[]
export type Matrix = Poly[][]

export const mod = (a: number, q: number): number => {
  const r = a % q
  return r < 0 ? r + q : r
}

/** Representative of a mod q closest to zero. */
export const centered = (a: number, q: number): number => {
  const r = mod(a, q)
  return r > q / 2 ? r - q : r
}

export const zeroPoly = (): Poly => new Array<number>(N).fill(0)

/** c * x^i */
export const monomial = (c: number, i: number): Poly => {
  const p = zeroPoly()
  p[i] = c
  return p
}

export const addPoly = (a: Poly, b: Poly, q: number): Poly => a.map((x, i) => mod(x + b[i]!, q))
export const subPoly = (a: Poly, b: Poly, q: number): Poly => a.map((x, i) => mod(x - b[i]!, q))

/** Multiply, remembering that x^N = -1: anything that wraps comes back negated. */
export function mulPoly(a: Poly, b: Poly, q: number): Poly {
  const out = zeroPoly()
  for (let i = 0; i < N; i++) {
    const ai = a[i]!
    if (ai === 0) continue
    for (let j = 0; j < N; j++) {
      const k = i + j
      if (k < N) out[k]! += ai * b[j]!
      else out[k - N]! -= ai * b[j]!
    }
  }
  return out.map((x) => mod(x, q))
}

export const addVec = (a: Vec, b: Vec, q: number): Vec => a.map((p, i) => addPoly(p, b[i]!, q))
export const subVec = (a: Vec, b: Vec, q: number): Vec => a.map((p, i) => subPoly(p, b[i]!, q))

export const dot = (a: Vec, b: Vec, q: number): Poly =>
  a.reduce((sum, p, i) => addPoly(sum, mulPoly(p, b[i]!, q), q), zeroPoly())

export const mulMatVec = (m: Matrix, v: Vec, q: number): Vec => m.map((row) => dot(row, v, q))
export const scaleVec = (c: Poly, v: Vec, q: number): Vec => v.map((p) => mulPoly(c, p, q))
export const transpose = (m: Matrix): Matrix => m[0]!.map((_, j) => m.map((row) => row[j]!))

/** Infinity norm: the largest absolute coefficient, using centred representatives. */
export const infinityNorm = (v: Vec, q: number): number => {
  let max = 0
  for (const p of v) for (const c of p) max = Math.max(max, Math.abs(centered(c, q)))
  return max
}

/** Two little-endian bytes per coefficient. Both toy moduli fit in 16 bits. */
export function encodeVec(v: Vec): Uint8Array {
  const out = new Uint8Array(v.length * N * 2)
  let at = 0
  for (const p of v)
    for (const c of p) {
      out[at++] = c & 255
      out[at++] = c >>> 8
    }
  return out
}

/** Uniform polynomial by rejection sampling 16-bit values below the largest multiple of q. */
export function uniformPoly(stream: (block: number) => Uint8Array, q: number): Poly {
  const limit = 65536 - (65536 % q)
  const out: Poly = []
  for (let block = 0; out.length < N; block++) {
    const bytes = stream(block)
    for (let i = 0; i + 1 < bytes.length && out.length < N; i += 2) {
      const x = bytes[i]! | (bytes[i + 1]! << 8)
      if (x < limit) out.push(x % q)
    }
  }
  return out
}

/** Small secrets in {-2..2}: (sum of 2 bits) - (sum of 2 bits). Consumes N/2 bytes. */
export function smallPoly(bytes: Uint8Array): Poly {
  const out: Poly = []
  for (let i = 0; i < N; i++) {
    const nibble = (bytes[i >> 1]! >> (4 * (i & 1))) & 15
    out.push((nibble & 1) + ((nibble >> 1) & 1) - ((nibble >> 2) & 1) - ((nibble >> 3) & 1))
  }
  return out
}
