// The kind of suite many projects have: it checks that things work, and that
// obviously wrong input is refused. Shaker copies ../src in from the toy engine.
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  Meter, SeededRng, TOY_KEM, bytesEqual, createToyHint, createToyHybrid, createToyKem, createToySig, createToyTool, toMessageBit, toHex,
} from '../src/index.ts'

const kem = createToyKem()
const sig = createToySig()
const hybrid = createToyHybrid()
const tool = createToyTool()
const hinted = createToyHint()

test('both sides agree on the shared secret', () => {
  const rng = new SeededRng('everyday-kem')
  for (let i = 0; i < 50; i++) {
    const { pk, sk } = kem.keygen(rng)
    const { c, key } = kem.encaps(pk, rng)
    assert.ok(bytesEqual(key, kem.decaps(sk, c)))
  }
})

test('key generation matches a stored answer', () => {
  const { pk } = kem.keygen({ read: (n) => new Uint8Array(n).fill(7) })
  assert.equal(toHex(pk.rho).slice(0, 16), '13b29bcfbf9b9999')
})

test('every coefficient rounds correctly', () => {
  for (let x = 0; x < TOY_KEM.q; x++)
    assert.equal(toMessageBit(x, new Meter()), x > TOY_KEM.q / 4 && x < (3 * TOY_KEM.q) / 4 ? 1 : 0)
})

test('the wrong secret key gives a different shared secret', () => {
  const rng = new SeededRng('everyday-wrong-key')
  const { c, key } = kem.encaps(kem.keygen(rng).pk, rng)
  assert.ok(!bytesEqual(key, kem.decaps(kem.keygen(rng).sk, c)))
})

test('honest signatures verify, and fail for another message', () => {
  const rng = new SeededRng('everyday-sig')
  const { pk, sk } = sig.keygen(rng)
  for (let i = 0; i < 50; i++) {
    const s = sig.sign(sk, `m${i}`, rng)
    assert.ok(sig.verify(pk, `m${i}`, s))
    assert.ok(!sig.verify(pk, `other ${i}`, s))
  }
})

test('hybrid handshakes agree', () => {
  const rng = new SeededRng('everyday-hybrid')
  for (let i = 0; i < 20; i++) {
    const { offer, secrets } = hybrid.start(rng)
    const { reply, key } = hybrid.answer(offer, rng)
    assert.ok(bytesEqual(key, hybrid.finish(secrets, reply)))
  }
})

test('a signed file verifies, and a changed one does not', () => {
  const rng = new SeededRng('everyday-file')
  const { pk, sk } = sig.keygen(rng)
  const file = rng.read(1000)
  const s = tool.signFile(sk, file, rng)
  assert.ok(tool.verifyFile(pk, file, s))
  file[999]! ^= 1
  assert.ok(!tool.verifyFile(pk, file, s))
})

test('signatures with hints verify, and fail for another message', () => {
  const rng = new SeededRng('everyday-hint')
  const { pk, sk } = hinted.keygen(rng)
  for (let i = 0; i < 20; i++) {
    const s = hinted.sign(sk, `m${i}`, rng)
    assert.ok(hinted.verify(pk, `m${i}`, s))
    assert.ok(!hinted.verify(pk, `other ${i}`, s))
  }
})
