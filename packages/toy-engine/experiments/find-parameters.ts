/**
 * How the magic numbers in the toy engine were found. Rerun with:
 *   node packages/toy-engine/experiments/find-parameters.ts
 */
const q = 3329
outer: for (let shift = 16; shift < 40; shift++) {
  const m = Math.round(2 ** shift / q)
  for (let t = 0; t < q; t++) {
    const n = 2 * t + 1664
    if (Math.floor((n * m) / 2 ** shift) !== Math.floor(n / q)) continue outer
  }
  console.log(`divide by ${q}: multiply by ${m}, shift right ${shift}`)
  break
}

/** Small prime-order curves y^2 = x^3 + ax + b, counted by tabulating squares. */
const isPrime = (n: number) => {
  if (n < 2 || n % 2 === 0) return n === 2
  for (let d = 3; d * d <= n; d += 2) if (n % d === 0) return false
  return true
}
let p = 2 ** 24 - 1
while (!isPrime(p) || p % 4 !== 3) p--
const squares = new Uint8Array(p)
for (let x = 1; x <= p >> 1; x++) squares[(x * x) % p] = 1
const a = p - 3
for (let b = 1; ; b++) {
  let order = 1
  for (let x = 0; x < p; x++) {
    const rhs = (((((x * x) % p) + a) % p) * x + b) % p
    order += rhs === 0 ? 1 : 2 * squares[rhs]!
  }
  if (order !== p && isPrime(order)) {
    console.log(`curve: p=${p} a=-3 b=${b} prime order=${order}`)
    break
  }
}
