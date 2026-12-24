import { SeededRng, TOY_KEM, bytesEqual, createToyKem, toHex, toyOpen, xof, type ByteSource } from '@cipherquake/toy-engine'
import { fail, pass, plural, recordMessage } from '../lab.ts'
import type { BugEntry } from '../types.ts'

/** The bug: ask once, ignore how much arrived. Whatever is missing stays zero. */
export function readSeedUnchecked(rng: ByteSource, length: number): Uint8Array {
  const seed = new Uint8Array(length)
  seed.set(rng.read(length))
  return seed
}

/** A random source that is still warming up: it hands out two bytes at a time. */
class SleepyRng implements ByteSource {
  delivered = 0
  readonly #inner: ByteSource
  constructor(inner: ByteSource) { this.#inner = inner }
  read(length: number): Uint8Array {
    const n = Math.min(length, 2)
    this.delivered += n
    return this.#inner.read(n)
  }
}

const POSSIBLE_SEEDS = 65_536

/** Stored answer for the seed 07 07 07 ... 07. */
const KNOWN_RHO = '13b29bcfbf9b9999'

export const badDice: BugEntry = {
  id: 'bad-dice',
  title: 'Bad Dice',
  tagline: 'A flawless algorithm, fed two random bytes and thirty zeros.',
  year: 2023,
  when: 'CIRCL advisory, May 2023',
  affected: ['Cloudflare CIRCL before 1.3.3 (Kyber and FrodoKEM shared secrets)', 'Precedent: Debian’s OpenSSL, 2008'],
  severity: { level: 'Moderate', basis: 'The CIRCL advisory is rated 5.3 (Moderate) and needs a rare failure. When the dice do fail, everything does.' },
  summary:
    'Keys are only as unpredictable as the random numbers behind them. If the random source fails quietly and nobody checks, the key looks perfectly normal and anyone can guess it.',
  technical:
    'Key generation expands a short random seed deterministically. If a short or failed read goes unnoticed, the seed keeps its zero-initialised bytes, its entropy collapses, and an attacker can enumerate seeds and compare public keys.',
  story: [
    {
      text: 'FIPS 203 and FIPS 204 require fresh random bytes from an approved generator whenever a key is made. Everything else is computed from them.',
      sources: ['fips203', 'fips204'],
    },
    {
      text: 'In May 2023 Cloudflare published CVE-2023-1732 for its CIRCL library. When sampling randomness for a shared secret, its Kyber and FrodoKEM code did not check whether the random source returned an error. In rare deployments that could make the shared secret predictable. Tom Thorogood is credited with finding it.',
      sources: ['circl', 'circl-cve'],
    },
    {
      text: 'The classic precedent is from 2008: OpenSSL on Debian-based systems used a generator that produced predictable numbers, which made keys open to brute-force guessing.',
      sources: ['debian'],
    },
    {
      text: 'Bernstein’s 2026 paper warns about the same family of mistakes in post-quantum code, giving the example of asking for 3 random bytes instead of 32. Functional tests do not notice. Our demo is a toy version of that warning, applied to key generation. It is not a replay of the CIRCL bug, which affected shared secrets.',
      sources: ['bernstein', 'circl'],
    },
  ],
  code: {
    language: 'TypeScript, simplified',
    correct: {
      code: `function readSeed(rng, length) {
  const seed = new Uint8Array(length)
  let filled = 0
  while (filled < length) {
    const chunk = rng.read(length - filled)
    if (chunk.length === 0) throw new Error('No randomness')
    seed.set(chunk, filled)
    filled += chunk.length
  }
  return seed
}`,
      highlight: [4, 5, 6, 7, 8],
    },
    broken: {
      code: `function readSeed(rng, length) {
  const seed = new Uint8Array(length) // all zeros


  // may return fewer bytes than we asked for
  seed.set(rng.read(length))



  return seed
}`,
      highlight: [5, 6],
    },
    simple:
      'You ask for 32 dice rolls and get two, because the dice are still warming up. The correct version keeps asking until it has all 32. The broken version writes down two rolls and thirty zeros, and carries on.',
    technical:
      'Many random APIs can return short counts or errors. The seed buffer starts at zero, so an ignored short read leaves a seed with 16 bits of entropy that is still 32 bytes long. All later hashing is deterministic and cannot add entropy back.',
  },
  mutation: {
    description: 'Read the seed once and ignore how many bytes arrived',
    file: 'toy-kem.ts',
    find: 'while (filled < length) {',
    replace: 'if (filled < length) {',
    apply: (s) => ({ ...s, kem: { ...s.kem, readSeed: readSeedUnchecked } }),
  },
  demo: {
    setup:
      'A sensor has just booted and is making its key. Its random source is still warming up and hands out two bytes at a time. You have its public key and a fast computer.',
    runLabel: 'Guess the seed',
    run(subject, seed, emit) {
      const rng = new SeededRng(`dice/${seed}`)
      const kem = createToyKem(subject.kem)
      const sleepy = new SleepyRng(rng)
      const { pk } = kem.keygen(sleepy)
      const recording = recordMessage(pk, rng, 'Sensor 12 online. Backup key under the mat.')

      emit({
        title: 'Look at the public key',
        detail: `It starts ${toHex(pk.rho.subarray(0, 8))}… and looks as random as any other. Nothing here says how it was made.`,
        tremor: 'calm',
      })

      // Hash each candidate seed and compare the first half of the public key.
      const candidate = new Uint8Array(TOY_KEM.seedBytes)
      for (let guess = 0; guess < POSSIBLE_SEEDS; guess++) {
        candidate[0] = guess & 255
        candidate[1] = guess >> 8
        if (bytesEqual(xof(32, 'kem-rho', candidate), pk.rho)) {
          const tried = guess + 1
          emit({
            title: 'Try every two-byte seed',
            detail: `Match on guess ${tried.toLocaleString('en-GB')}: the seed is ${toHex(candidate.subarray(0, 2))} followed by thirty zero bytes.`,
            tremor: 'tremor',
          })
          const stolen = createToyKem().keygen({ read: (n) => candidate.slice(0, n) })
          const text = toyOpen(kem.decaps(stolen.sk, recording.ciphertext), recording.sealed)
          emit({
            title: 'Regenerate the key and open the message',
            detail: text ? `Decrypted with the regenerated key: “${text}”` : 'The regenerated key does not open it.',
            tremor: text ? 'quake' : 'tremor',
          })
          return {
            attackSucceeded: text !== null,
            headline: text ? 'Secret key regenerated from scratch' : 'The regenerated key does not work',
            detail: 'No maths was broken. The attacker ran ordinary key generation with the right seed, because there were so few to try.',
            facts: [
              { label: 'Seeds tried', value: tried.toLocaleString('en-GB') },
              { label: 'Seeds possible', value: POSSIBLE_SEEDS.toLocaleString('en-GB') },
              { label: 'Random bytes used', value: `${sleepy.delivered} of 32` },
            ],
          }
        }
        if (guess === POSSIBLE_SEEDS / 2) {
          emit({ title: 'Try every two-byte seed', detail: `${plural(guess, 'guess', 'guesses')} and no match yet.`, tremor: 'calm' })
        }
      }

      emit({
        title: 'Run out of guesses',
        detail: 'Every two-byte seed tried, no match. The sensor waited until it had all 32 bytes.',
        tremor: 'calm',
      })
      return {
        attackSucceeded: false,
        headline: 'No seed matches',
        detail: 'The same sleepy random source, but this version kept asking until the seed was full. There are now 2^256 possible seeds instead of 65,536.',
        facts: [
          { label: 'Seeds tried', value: POSSIBLE_SEEDS.toLocaleString('en-GB') },
          { label: 'Seeds possible', value: '2^256' },
          { label: 'Random bytes used', value: `${sleepy.delivered} of 32` },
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
      why: 'A guessable key works exactly as well as a good one. Working is not the property that failed.',
      run(subject) {
        const kem = createToyKem(subject.kem)
        const rng = new SeededRng('dice-round-trip')
        for (let i = 0; i < 50; i++) {
          const { pk, sk } = kem.keygen(new SleepyRng(rng))
          const { c, key } = kem.encaps(pk, rng)
          if (!bytesEqual(key, kem.decaps(sk, c))) return fail(`Keys differ on run ${i + 1}.`)
        }
        return pass('50 out of 50 shared secrets match.')
      },
    },
    {
      id: 'known-seed',
      name: 'Known-answer test',
      description: 'Feed a fixed 32-byte seed and compare the key with a stored answer.',
      detects: false,
      why: 'The test supplies its own perfect randomness, so the faulty reading code never meets a short read. Known-answer tests are excellent, but this bug lives just outside them.',
      run(subject) {
        const { pk } = createToyKem(subject.kem).keygen({ read: (n) => new Uint8Array(n).fill(7) })
        return toHex(pk.rho).startsWith(KNOWN_RHO)
          ? pass('Key matches the stored answer.')
          : fail('Key does not match the stored answer.')
      },
    },
    {
      id: 'short-read',
      name: 'Give it a faulty random source',
      description: 'Supply two bytes at a time. Key generation must collect all 32 or refuse.',
      detects: true,
      why: 'It breaks the dependency on purpose and watches what the code does. Failure injection is how you test error handling that never runs on a good day.',
      run(subject) {
        const sleepy = new SleepyRng(new SeededRng('dice-short'))
        try {
          createToyKem(subject.kem).keygen(sleepy)
        } catch {
          return pass('Key generation refused to continue.')
        }
        return sleepy.delivered >= TOY_KEM.seedBytes
          ? pass(`Key generation kept asking until it had ${sleepy.delivered} bytes.`)
          : fail(`Key generation was satisfied with ${sleepy.delivered} random bytes.`)
      },
    },
    {
      id: 'collisions',
      name: 'Look for duplicate keys',
      description: 'Boot 1,500 sensors with sleepy random sources and check no two share a key.',
      detects: true,
      why: 'With 65,536 possible keys, about 17 pairs of sensors out of 1,500 will match. It works here because the toy is badly starved. A generator with 100 bits of entropy would be too weak and would still pass.',
      run(subject) {
        const kem = createToyKem(subject.kem)
        const rng = new SeededRng('dice-collisions')
        const seen = new Set<string>()
        for (let i = 0; i < 1500; i++) seen.add(toHex(kem.keygen(new SleepyRng(rng)).pk.rho))
        const duplicates = 1500 - seen.size
        return duplicates === 0
          ? pass('1,500 sensors, 1,500 different keys.')
          : fail(`${plural(duplicates, 'sensor')} got a key that was already in use.`)
      },
    },
  ],
  fix: {
    text: 'Check every call to the random source, treat a short or failed read as fatal or keep reading, and never start from a buffer that is valid when empty. CIRCL fixed its version in 1.3.3.',
    sources: ['circl'],
  },
  takeaway: 'Test your code with a broken random source, because one day it will have one.',
  sources: [
    { id: 'fips203', title: 'NIST FIPS 203, ML-KEM, section 3.3', url: 'https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.203.pdf' },
    { id: 'fips204', title: 'NIST FIPS 204, ML-DSA, section 3.6.1', url: 'https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.204.pdf' },
    { id: 'circl', title: 'CIRCL advisory GHSA-2q89-485c-9j2x', url: 'https://github.com/cloudflare/circl/security/advisories/GHSA-2q89-485c-9j2x' },
    { id: 'circl-cve', title: 'CVE-2023-1732', url: 'https://www.cve.org/CVERecord?id=CVE-2023-1732' },
    { id: 'debian', title: 'CVE-2008-0166 (Debian OpenSSL)', url: 'https://www.cve.org/CVERecord?id=CVE-2008-0166' },
    { id: 'bernstein', title: 'D. J. Bernstein, “Exploiting ML-DSA bugs” (1 June 2026), section 3.2.1', url: 'https://cr.yp.to/papers/mldsa-20260601.pdf' },
  ],
}
