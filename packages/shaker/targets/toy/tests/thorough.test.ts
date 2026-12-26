// The tests the everyday suite is missing. Each one follows a Museum lesson.
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  Meter, SeededRng, TOY_KEM, TOY_SIG, TOY_TOOL, createToyHybrid, createToyKem, createToySig, createToyTool, hintsInOrder, infinityNorm,
  maskFromSignature, mod, rejectionKey, type ByteSource,
} from '../src/index.ts'

const kem = createToyKem()
const sig = createToySig()

test('KyberSlash: no division touches secret data', () => {
  const rng = new SeededRng('thorough-meter')
  const { pk, sk } = kem.keygen(rng)
  const meter = new Meter()
  kem.decaps(sk, kem.encaps(pk, rng).c, meter)
  assert.equal(meter.secretDivisions, 0)
})

test('Missing Tamper Check: a nudged ciphertext gives exactly the prescribed rejection key', () => {
  const rng = new SeededRng('thorough-reject')
  const { pk, sk } = kem.keygen(rng)
  const { c } = kem.encaps(pk, rng)
  const nudged = { u: c.u, v: c.v.map((x, i) => (i === 0 ? mod(x + 1, TOY_KEM.q) : x)) }
  assert.deepEqual(kem.decaps(sk, nudged), rejectionKey(sk.z, nudged))
})

test('Original Dilithium Bug: neighbouring mask values are independent', () => {
  const rng = new SeededRng('thorough-masks')
  const { sk } = sig.keygen(rng)
  let equal = 0
  for (let i = 0; i < 20; i++)
    for (const y of maskFromSignature(sig.sign(sk, `m${i}`, rng), sk.s1))
      for (let j = 0; j < y.length; j += 2) if (y[j] === y[j + 1]) equal++
  assert.ok(equal <= 5, `${equal} of 640 pairs are equal`)
})

test('Bad Dice: key generation survives a random source that returns too little', () => {
  const rng = new SeededRng('thorough-short')
  let delivered = 0
  const short: ByteSource = { read: (n) => { const b = rng.read(Math.min(n, 2)); delivered += b.length; return b } }
  kem.keygen(short)
  assert.ok(delivered >= TOY_KEM.seedBytes, `satisfied with ${delivered} bytes`)
})

test('The Check That Never Ran: a response just over the limit is refused', () => {
  const rng = new SeededRng('thorough-limit')
  const { pk, sk } = sig.keygen(rng)
  const limit = TOY_SIG.gamma1 - TOY_SIG.beta
  const over = sig.sign(sk, 'm', rng, {
    acceptResponse: (z) => infinityNorm(z, TOY_SIG.q) >= limit && z.flat().every((x) => x > -TOY_SIG.gamma1 && x <= TOY_SIG.gamma1),
  })
  assert.equal(sig.verify(pk, 'm', over), false)
})

test('Only the First 16 Megabytes: a file one byte too long gives an error', () => {
  const rng = new SeededRng('thorough-file')
  const { sk } = sig.keygen(rng)
  const tool = createToyTool()
  tool.signFile(sk, new Uint8Array(TOY_TOOL.bufferBytes), rng)
  assert.throws(() => tool.signFile(sk, new Uint8Array(TOY_TOOL.bufferBytes + 1), rng))
})

test('The Last 32 Bytes: a change to the very last number is noticed', () => {
  const rng = new SeededRng('thorough-last')
  const { pk, sk } = kem.keygen(rng)
  const { c } = kem.encaps(pk, rng)
  const nudged = { u: c.u, v: c.v.map((x, i) => (i === c.v.length - 1 ? mod(x + 1, TOY_KEM.q) : x)) }
  assert.deepEqual(kem.decaps(sk, nudged), rejectionKey(sk.z, nudged))
})

test('The Lock That Was Zero: both sides refuse a zero', () => {
  const rng = new SeededRng('thorough-zero')
  const hybrid = createToyHybrid()
  const { offer, secrets } = hybrid.start(rng)
  const { reply } = hybrid.answer(offer, rng)
  assert.throws(() => hybrid.answer({ ...offer, point: null }, rng))
  assert.throws(() => hybrid.finish(secrets, { ...reply, point: null }))
})

test('One Character Too Many: hints may go up, but not down or stay the same', () => {
  assert.equal(hintsInOrder([3, 4]), true)
  assert.equal(hintsInOrder([4, 3]), false)
  assert.equal(hintsInOrder([3, 3]), false)
})
