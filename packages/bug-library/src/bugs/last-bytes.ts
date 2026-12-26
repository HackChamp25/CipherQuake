import {
  Meter, N, SeededRng, TOY_KEM, bytesEqual, centered, correctKemParts, createToyKem, encodeCiphertext, mod, solveMod,
  toMessageBit, toyOpen, toySeal, type KemCiphertext,
} from '@cipherquake/toy-engine'
import { countRight, fail, flatSecret, markCells, pass, plural, readRecording, recordMessage, unflatten } from '../lab.ts'
import type { BugEntry } from '../types.ts'

const { q, k, messageBytes } = TOY_KEM
const NUMBERS = (k + 1) * N
const UNCHECKED = 2

/** The bug: the comparison loop ends two numbers early. */
const almostMatches = (received: KemCiphertext, again: KemCiphertext): boolean =>
  bytesEqual(encodeCiphertext(received).subarray(0, -2 * UNCHECKED), encodeCiphertext(again).subarray(0, -2 * UNCHECKED))

const nudge = (c: KemCiphertext, at: number, by = 1): KemCiphertext => {
  const out = structuredClone(c)
  const poly = [...out.u, out.v][Math.floor(at / N)]!
  poly[at % N] = mod(poly[at % N]! + by, q)
  return out
}

/** The smallest value that decrypts to 1 instead of 0. */
const TIPPING_POINT = (() => {
  let x = 0
  while (toMessageBit(x, new Meter()) === 0) x++
  return x
})()
/** Far more than the noise in any honest message. */
const REACH = 128

export const lastBytes: BugEntry = {
  id: 'last-bytes',
  title: 'The Last 32 Bytes',
  tagline: 'It checked 98% of the message. That was not enough.',
  year: 2026,
  when: 'Fixed May 2026, disclosed 25 June 2026',
  affected: ['wolfSSL 5.7.0 to 5.9.1 (ML-KEM-1024, AVX2 code)'],
  severity: { level: 'High', basis: 'CVE-2026-10097 is scored 8.3 (High).' },
  summary:
    'The tamper check was there, it ran, and it caught nearly everything. But fast code for one type of processor stopped 32 bytes before the end of a 1,568-byte message. Those few bytes were enough to work out the secret key.',
  technical:
    'The AVX2 comparison in ML-KEM-1024 decapsulation covered 1,536 of 1,568 ciphertext bytes. Changes confined to the tail of the second ciphertext component bypass implicit rejection, which gives an attacker a plaintext-checking oracle on the coefficients stored there.',
  story: [
    {
      text: 'ML-KEM must re-encrypt what it decrypted and compare the result with the whole message. That is what stops doctored messages from leaking the key.',
      sources: ['fips203'],
    },
    {
      text: 'wolfSSL has a hand-tuned version of that comparison for processors with AVX2 instructions. For the largest size, ML-KEM-1024, it compared 1,536 of 1,568 bytes and ignored the last 32.',
      sources: ['cve'],
    },
    {
      text: 'The finder is credited as 007bsd. Their proof of concept recovered a full private key about 98% of the time, with roughly 350 chosen messages and no timing measurements. It works when the same key is used again and again.',
      sources: ['cve'],
    },
    {
      text: 'The repair was merged on 12 May 2026, in a pull request that lists “Fuzz test” under testing. The CVE was published on 25 June.',
      sources: ['pr', 'cve'],
    },
  ],
  code: {
    language: 'TypeScript, simplified',
    correct: {
      code: `const SIZE = 1568

function sameMessage(received, again) {
  let difference = 0
  for (let i = 0; i < SIZE; i++)
    difference |= received[i] ^ again[i]
  return difference === 0
}`,
      highlight: [5],
    },
    broken: {
      code: `const SIZE = 1568

function sameMessage(received, again) {
  let difference = 0
  for (let i = 0; i < 1536; i++)
    difference |= received[i] ^ again[i]
  return difference === 0
}`,
      highlight: [5],
    },
    simple:
      'A guard compares your passport with the original, letter by letter, but always stops before the last two letters. A forger who knows that can change those two as often as they like, and learn something each time.',
    technical:
      'The original is vector assembly, not a loop. The toy ignores the last 2 of its 96 numbers, almost the same share as 32 of 1,568 bytes. Real ML-KEM also compresses its ciphertext, which makes the attack less exact than this one.',
  },
  mutation: {
    description: 'Compare all but the last two numbers of the ciphertext',
    file: 'toy-kem.ts',
    find: 'return bytesEqual(encodeCiphertext(received), encodeCiphertext(reencrypted))',
    replace: 'return bytesEqual(encodeCiphertext(received).subarray(0, -4), encodeCiphertext(reencrypted).subarray(0, -4))',
    apply: (s) => ({ ...s, kem: { ...s.kem, ciphertextMatches: almostMatches } }),
  },
  demo: {
    setup:
      'The station checks every message for tampering, and replies only if it opens. You suspect the check stops early. Write your own messages, change nothing but the last two numbers, and watch for replies.',
    runLabel: 'Bend the last two numbers',
    run(subject, seed, emit) {
      const rng = new SeededRng(`last-bytes/${seed}`)
      const station = createToyKem(subject.kem)
      const mine = createToyKem(correctKemParts)
      const { pk, sk } = station.keygen(rng)
      const recording = recordMessage(pk, rng, 'Fault line moved 4 cm overnight. Say nothing yet.')
      const truth = flatSecret(sk)
      let questions = 0
      let replies = 0

      emit({
        title: 'Intercept a message',
        detail: 'You recorded one encrypted message earlier. You also have the public key, like everyone else.',
        tremor: 'calm',
        secret: markCells(truth, []),
      })

      // An all-zero secret message. Pushing one of its numbers up eventually flips a bit.
      // Where it flips reveals the noise there, and that is one exact equation about the key.
      const rows: number[][] = []
      const rhs: number[] = []
      let guess: number[] = []
      for (let round = 1; guess.length === 0 && round <= 40; round++) {
        const m = rng.read(messageBytes)
        m[messageBytes - 1]! &= 0b0011_1111 // the two bits we will push start at 0
        const { key, coins } = mine.derive(m, sk.pkHash)
        const c = mine.encrypt(pk, m, coins)
        const ping = toySeal(key, 'ping')
        for (const i of [N - 2, N - 1]) {
          const opens = (push: number) => {
            questions++
            const ok = toyOpen(station.decaps(sk, nudge(c, k * N + i, push)), ping) !== null
            if (ok) replies++
            return ok
          }
          let [low, high] = [TIPPING_POINT - REACH, TIPPING_POINT + REACH]
          while (low < high) {
            const push = Math.floor((low + high) / 2)
            if (opens(push)) low = push + 1
            else high = push
          }
          const noise = TIPPING_POINT - low
          rhs.push(c.v[i]! - noise)
          rows.push(c.u.flatMap((u) => Array.from({ length: N }, (_, j) => (j <= i ? u[i - j]! : -u[N + i - j]!))))
        }
        if (round % 8 === 0 || round === 1) {
          emit({
            title: round === 1 ? 'Bend the first message' : `Bend ${round} messages`,
            detail: replies > 0
              ? `${plural(questions, 'question')}, ${plural(replies, 'reply', 'replies')}. The station does not notice. You have ${rows.length} equations and need 64.`
              : `${plural(questions, 'question')}, no replies at all. Even the smallest change is noticed.`,
            tremor: replies > 0 ? 'tremor' : 'calm',
            secret: markCells(truth, []),
          })
        }
        if (rows.length >= k * N) {
          const solution = solveMod(rows, rhs, q)?.map((x) => centered(x, q))
          if (solution?.every((x) => Math.abs(x) <= 2)) guess = solution
          else if (replies === 0) break
        }
      }

      const text = guess.length > 0 ? readRecording(recording, pk, sk.pkHash, unflatten(guess)) : null
      const cells = markCells(truth, guess)
      emit({
        title: text ? 'Solve the equations and open the recording' : 'Solve the equations',
        detail: text ? `Decrypted with the stolen key: “${text}”` : 'Without replies, the equations are nonsense. They have no sensible solution.',
        tremor: text ? 'quake' : 'calm',
        secret: cells,
      })
      return {
        attackSucceeded: text !== null,
        headline: text ? 'Secret key recovered through a tiny gap' : 'No gap to squeeze through',
        detail: text
          ? 'You never touched the 94 numbers that were checked. The two that were not gave you all 64 secret numbers.'
          : 'The whole message is compared, so every change leads to a key you cannot predict.',
        facts: [
          { label: 'Questions sent', value: questions.toLocaleString('en-GB') },
          { label: 'Replies received', value: replies.toLocaleString('en-GB') },
          { label: 'Secret recovered', value: text ? `${countRight(cells)} of 64` : 'None' },
        ],
      }
    },
  },
  tests: [
    {
      id: 'round-trip',
      name: 'Encrypt, then decrypt',
      description: 'Make 50 keys and check both sides always agree on the shared secret.',
      detects: false,
      why: 'Honest messages match in full, so it makes no difference how much of them is compared.',
      run(subject) {
        const kem = createToyKem(subject.kem)
        const rng = new SeededRng('last-round-trip')
        for (let i = 0; i < 50; i++) {
          const { pk, sk } = kem.keygen(rng)
          const { c, key } = kem.encaps(pk, rng)
          if (!bytesEqual(key, kem.decaps(sk, c))) return fail(`Keys differ on run ${i + 1}.`)
        }
        return pass('50 out of 50 shared secrets match.')
      },
    },
    {
      id: 'front-only',
      name: 'Tamper with the start',
      description: 'Change the first number of 50 messages. The key must change every time.',
      detects: false,
      why: 'This would have caught the missing check in our other exhibit. Here the check exists and works, at the start. It just gives up before the end.',
      run(subject) {
        const kem = createToyKem(subject.kem)
        const rng = new SeededRng('last-front')
        for (let i = 0; i < 50; i++) {
          const { pk, sk } = kem.keygen(rng)
          const { c, key } = kem.encaps(pk, rng)
          if (bytesEqual(key, kem.decaps(sk, nudge(c, 0)))) return fail(`Changed message ${i + 1} gave the original key.`)
        }
        return pass('50 out of 50 changes were noticed.')
      },
    },
    {
      id: 'random-spots',
      name: 'Tamper in 20 random places',
      description: 'Change one number at a time, at 20 places picked at random from 96.',
      detects: false,
      why: 'Only 2 of the 96 numbers are unprotected, so 20 random picks miss both about two times in three. We fixed the picks to a run that misses. Random testing finds big holes fast and small holes slowly.',
      run(subject) {
        const kem = createToyKem(subject.kem)
        const rng = new SeededRng('last-random-1')
        const { pk, sk } = kem.keygen(rng)
        const { c, key } = kem.encaps(pk, rng)
        for (let i = 0; i < 20; i++) {
          const at = Math.floor(rng.float() * NUMBERS)
          if (bytesEqual(key, kem.decaps(sk, nudge(c, at)))) return fail(`A change to number ${at + 1} went unnoticed.`)
        }
        return pass('20 out of 20 changes were noticed.')
      },
    },
    {
      id: 'every-spot',
      name: 'Tamper with every number in turn',
      description: 'Change each of the 96 numbers by one. The key must change every time.',
      detects: true,
      why: 'No luck involved. The message is short, so check all of it. For real ML-KEM-1024 that is 1,568 bytes, which takes a computer almost no time.',
      run(subject) {
        const kem = createToyKem(subject.kem)
        const rng = new SeededRng('last-every')
        const { pk, sk } = kem.keygen(rng)
        const { c, key } = kem.encaps(pk, rng)
        const missed = Array.from({ length: NUMBERS }, (_, at) => at).filter((at) => bytesEqual(key, kem.decaps(sk, nudge(c, at))))
        return missed.length === 0
          ? pass('All 96 changes were noticed.')
          : fail(`Changes to numbers ${missed.map((at) => at + 1).join(' and ')} went unnoticed.`)
      },
    },
    {
      id: 'compare-ends',
      name: 'Test the comparison on its own',
      description: 'Give the comparison two messages that differ only in the very last number.',
      detects: true,
      why: 'Loops go wrong at their ends. Testing the first and last positions directly is cheap, and it should be repeated for every hand-tuned version of the code, on a machine that actually uses it.',
      run(subject) {
        const kem = createToyKem()
        const rng = new SeededRng('last-ends')
        const { c } = kem.encaps(kem.keygen(rng).pk, rng)
        if (!subject.kem.ciphertextMatches(c, structuredClone(c))) return fail('Identical messages were called different.')
        for (const at of [0, NUMBERS - 1])
          if (subject.kem.ciphertextMatches(c, nudge(c, at))) return fail(`Messages that differ in number ${at + 1} were called identical.`)
        return pass('Differences at both ends were noticed.')
      },
    },
  ],
  fix: {
    text: 'Compare every byte, and take the length from the message instead of writing it by hand. wolfSSL corrected the AVX2 code, and its CVE record lists versions up to 5.9.1 as affected.',
    sources: ['pr', 'cve'],
  },
  takeaway: 'Almost checking is not checking. Test the first byte, the last byte and every fast path.',
  sources: [
    { id: 'fips203', title: 'NIST FIPS 203, ML-KEM (13 August 2024), section 6.3', url: 'https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.203.pdf' },
    { id: 'cve', title: 'CVE-2026-10097', url: 'https://www.cve.org/CVERecord?id=CVE-2026-10097' },
    { id: 'pr', title: 'wolfSSL pull request 10430, “ML-KEM: fix AVX2 assembly”', url: 'https://github.com/wolfSSL/wolfssl/pull/10430' },
  ],
}
