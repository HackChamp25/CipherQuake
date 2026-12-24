import { mod } from './ring.ts'
import { inverse } from './linear.ts'
import { xof, type ByteSource } from './rng.ts'

/**
 * TOY-CURVE: y^2 = x^3 - 3x + 31 over a 24-bit prime field. NOT REAL SECURITY.
 *
 * Prime group order, so no small-subgroup surprises. Real curves use fields of
 * about 256 bits. Products of two field elements stay below 2^48, so ordinary
 * numbers are exact. Used by the Simulator (Phase 2).
 */
export const TOY_CURVE = { name: 'TOY-CURVE-24', p: 16777199, a: -3, b: 31, order: 16782299 } as const
const { p, a, b, order } = TOY_CURVE

/** null is the point at infinity. */
export type Point = { x: number; y: number } | null

export const isOnCurve = (P: Point): boolean =>
  P === null || mod(P.y * P.y, p) === mod(mod(mod(P.x * P.x, p) + a, p) * P.x + b, p)

export function addPoints(P: Point, Q: Point): Point {
  if (P === null) return Q
  if (Q === null) return P
  if (P.x === Q.x && mod(P.y + Q.y, p) === 0) return null
  const slope = P.x === Q.x
    ? mod(mod(3 * mod(P.x * P.x, p) + a, p) * inverse(2 * P.y, p), p)
    : mod(mod(Q.y - P.y, p) * inverse(Q.x - P.x, p), p)
  const x = mod(slope * slope - P.x - Q.x, p)
  return { x, y: mod(slope * mod(P.x - x, p) - P.y, p) }
}

/** Double-and-add. Not constant time, and proud of it: this is a toy. */
export function multiplyPoint(scalar: number, P: Point): Point {
  let result: Point = null
  let step = P
  for (let n = mod(scalar, order); n > 0; n = Math.floor(n / 2)) {
    if (n % 2 === 1) result = addPoints(result, step)
    step = addPoints(step, step)
  }
  return result
}

/** p = 3 mod 4, so a square root is one exponentiation. */
function squareRoot(n: number): number | null {
  let [result, base] = [1, n]
  for (let e = (p + 1) / 4; e > 0; e = Math.floor(e / 2)) {
    if (e % 2 === 1) result = mod(result * base, p)
    base = mod(base * base, p)
  }
  return mod(result * result, p) === n ? result : null
}

/** The first x with a point above it. Any non-zero point generates a prime-order group. */
export const generator: NonNullable<Point> = (() => {
  for (let x = 1; ; x++) {
    const y = squareRoot(mod(mod(mod(x * x, p) + a, p) * x + b, p))
    if (y !== null && y !== 0) return { x, y: Math.min(y, p - y) }
  }
})()

export function curveKeygen(rng: ByteSource): { secret: number; public: NonNullable<Point> } {
  for (;;) {
    const r = rng.read(4)
    const n = (r[0]! + r[1]! * 2 ** 8 + r[2]! * 2 ** 16 + (r[3]! & 15) * 2 ** 24)
    const secret = n % order
    const point = multiplyPoint(secret, generator)
    if (point) return { secret, public: point }
  }
}

export function curveSharedKey(secret: number, theirs: NonNullable<Point>): Uint8Array {
  if (!isOnCurve(theirs)) throw new Error('Point is not on the curve')
  const shared = multiplyPoint(secret, theirs)
  if (!shared) throw new Error('Shared point is infinity')
  return xof(32, 'curve-dh', Uint8Array.of(shared.x & 255, (shared.x >> 8) & 255, shared.x >> 16))
}
