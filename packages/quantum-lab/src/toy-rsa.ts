/** TOY-RSA: textbook RSA with numbers a child could factor. No padding, no security. */
export interface ToyRsaKey { n: number; e: number }

export const TOY_RSA_KEYS: readonly ToyRsaKey[] = [
  { n: 15, e: 3 }, { n: 21, e: 5 }, { n: 33, e: 3 }, { n: 35, e: 5 }, { n: 77, e: 7 }, { n: 91, e: 5 },
]

export const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))

export function powMod(base: number, exponent: number, n: number): number {
  let result = 1 % n
  let square = base % n
  for (let e = exponent; e > 0; e = Math.floor(e / 2)) {
    if (e % 2) result = (result * square) % n
    square = (square * square) % n
  }
  return result
}

export const toyRsaEncrypt = ({ n, e }: ToyRsaKey, message: number): number => powMod(message, e, n)

/** With both factors in hand, anyone can work out the private number. */
export function toyRsaDecrypt({ n, e }: ToyRsaKey, factors: readonly [number, number], ciphertext: number): number {
  const phi = (factors[0] - 1) * (factors[1] - 1)
  let d = 1
  while ((d * e) % phi !== 1) d++
  return powMod(ciphertext, d, n)
}
