/**
 * Measures how reliable the toy schemes are. Results are recorded in
 * packages/toy-engine/PARAMETERS.md. Rerun with: pnpm measure
 */
import {
  Meter, SeededRng, TOY_KEM, bytesEqual, centered, createToyHint, createToyKem, createToySig, dot, encodeMessage, subPoly,
} from '../src/index.ts'

const deadline = (seconds: number) => { const end = performance.now() + seconds * 1000; return () => performance.now() < end }

const kem = createToyKem()
const rng = new SeededRng('measure')
let runs = 0
let failures = 0
let noises = 0
let squares = 0
let worst = 0
const over = new Map([12289, 3329, 257, 193, 127, 97, 61].map((modulus) => [modulus, 0]))
let more = deadline(15)
while (more()) {
  const { pk, sk } = kem.keygen(rng)
  for (let i = 0; i < 20; i++) {
    const { c, key } = kem.encaps(pk, rng)
    runs++
    if (!bytesEqual(key, kem.decaps(sk, c))) failures++
    const noise = subPoly(subPoly(c.v, dot(sk.s, c.u, TOY_KEM.q), TOY_KEM.q), encodeMessage(kem.decrypt(sk, c, new Meter())), TOY_KEM.q)
      .map((x) => Math.abs(centered(x, TOY_KEM.q)))
    const peak = Math.max(...noise)
    worst = Math.max(worst, peak)
    for (const n of noise) { noises++; squares += n * n }
    for (const [modulus, count] of over) if (peak >= modulus / 4) over.set(modulus, count + 1)
  }
}
console.log(`TOY-KEM: ${failures} failures in ${runs} round trips; noise sd ${Math.sqrt(squares / noises).toFixed(1)}, worst ${worst}, limit ${Math.floor(TOY_KEM.q / 4)}`)
for (const [modulus, count] of over) console.log(`  same noise with q=${modulus}: would fail ${((100 * count) / runs).toFixed(3)}% of runs`)

const sig = createToySig()
let signatures = 0
let rejected = 0
let attempts = 0
let maxAttempts = 0
more = deadline(15)
while (more()) {
  const { pk, sk } = sig.keygen(rng)
  for (let i = 0; i < 20; i++) {
    const s = sig.sign(sk, `message ${i}`, rng)
    signatures++
    attempts += s.attempts
    maxAttempts = Math.max(maxAttempts, s.attempts)
    if (!sig.verify(pk, `message ${i}`, s)) rejected++
  }
}
console.log(`TOY-SIG: ${rejected} honest signatures rejected out of ${signatures}; ${(attempts / signatures).toFixed(2)} attempts on average, worst ${maxAttempts}`)

const hinted = createToyHint()
let hintRuns = 0
let hintRejected = 0
let hints = 0
let mostHints = 0
let noHints = 0
more = deadline(15)
while (more()) {
  const { pk, sk } = hinted.keygen(rng)
  const s = hinted.sign(sk, 'message', rng)
  hintRuns++
  hints += s.hints.length
  mostHints = Math.max(mostHints, s.hints.length)
  if (s.hints.length === 0) noHints++
  if (!hinted.verify(pk, 'message', s)) hintRejected++
}
console.log(`TOY-HINT: ${hintRejected} honest signatures rejected out of ${hintRuns}; ${(hints / hintRuns).toFixed(2)} hints on average, most ${mostHints}, none in ${((100 * noHints) / hintRuns).toFixed(0)}%`)
