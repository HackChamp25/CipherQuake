import {
  N, SeededRng, TOY_KEM, bytesEqual, createToyKem, mod, rejectionKey, toyOpen, toySeal, uniformPoly, xof,
} from '@cipherquake/toy-engine'
import {
  countRight, fail, flatSecret, markCells, pass, plural, probe, readRecording, recordMessage, searchSmall, unflatten,
} from '../lab.ts'
import type { BugEntry } from '../types.ts'

const { q, k, messageBytes } = TOY_KEM

export const tamperCheck: BugEntry = {
  id: 'tamper-check',
  title: 'The Missing Tamper Check',
  tagline: 'Decryption that never asks whether it is being toyed with.',
  year: 2024,
  when: 'Disclosed 2024 and 2026',
  affected: ['liboqs before 0.12.0 (HQC)', 'wolfSSL 5.7.4 to 5.9.1 (ML-KEM, ARM64 NEON code)'],
  severity: { level: 'High', basis: 'CVE-2024-54137 is scored 7.4 (High). CVE-2026-6330 is scored 6.3 (Medium).' },
  summary:
    'After decrypting, a KEM must re-encrypt the result and confirm it matches what arrived. Skip that check and an attacker can send doctored ciphertexts, watch how the victim reacts, and work out the secret key.',
  technical:
    'ML-KEM gets chosen-ciphertext security from the Fujisaki-Okamoto transform: decapsulation re-encrypts the decrypted message and, on mismatch, returns a pseudorandom key derived from a secret z. Without the comparison only the underlying IND-CPA scheme is left, and key reuse allows reaction attacks.',
  story: [
    {
      text: 'FIPS 203 requires the check: decapsulation re-encrypts what it decrypted, compares, and quietly returns an unrelated key if anything differs. That is called implicit rejection.',
      sources: ['fips203'],
    },
    {
      text: 'The danger was understood early. In 2016 Scott Fluhrer showed that several lattice-style key exchanges break if the same key share is reused.',
      sources: ['fluhrer'],
    },
    {
      text: 'In December 2024 the liboqs project published CVE-2024-54137. Two interacting bugs in the HQC reference implementation meant malformed ciphertexts were never rejected. Célian Glénaz and Dahmun Goudarzi of Quarkslab found it. The advisory says no concrete attack had been identified.',
      sources: ['liboqs'],
    },
    {
      text: 'In June 2026 came CVE-2026-6330. wolfSSL’s ML-KEM code for ARM64 NEON compared only half of the ciphertext, so changes to the rest could go unnoticed. The finder is listed as Nicholas Carlini from Anthropic.',
      sources: ['wolfssl-cve', 'wolfssl'],
    },
  ],
  code: {
    language: 'TypeScript, simplified',
    correct: {
      code: `function decapsulate(sk, ciphertext) {
  const m = decrypt(sk, ciphertext)
  const { key, coins } = derive(m, sk.pkHash)

  const again = encrypt(sk.pk, m, coins)
  if (sameBytes(ciphertext, again)) return key
  return rejectionKey(sk.z, ciphertext)
}`,
      highlight: [5, 6, 7],
    },
    broken: {
      code: `function decapsulate(sk, ciphertext) {
  const m = decrypt(sk, ciphertext)
  const { key } = derive(m, sk.pkHash)

  // re-encryption check missing
  return key

}`,
      highlight: [5, 6],
    },
    simple:
      'Imagine a sealed letter. The correct version checks the seal before replying, and answers tampered letters with gibberish. The broken version replies to anything, and each reply reveals a little about the reader.',
    technical:
      'The real comparison must also be constant time and must not reveal its result. The conditional here is written as an if for readability. The toy ciphertext is uncompressed, which makes probing easier but does not change the principle.',
  },
  mutation: {
    description: 'Accept every ciphertext without comparing it to the re-encryption',
    file: 'toy-kem.ts',
    find: 'return bytesEqual(encodeCiphertext(received), encodeCiphertext(reencrypted))',
    replace: 'return received !== reencrypted',
    apply: (s) => ({ ...s, kem: { ...s.kem, ciphertextMatches: () => true } }),
  },
  demo: {
    setup:
      'The station replies whenever a message opens correctly. Send it doctored ciphertexts and note only one thing: did it reply?',
    runLabel: 'Send doctored ciphertexts',
    run(subject, seed, emit) {
      const rng = new SeededRng(`tamper/${seed}`)
      const kem = createToyKem(subject.kem)
      const { pk, sk } = kem.keygen(rng)
      const recording = recordMessage(pk, rng, 'Aftershock expected 03:40. Tell nobody.')
      const truth = flatSecret(sk)
      let questions = 0

      /** Victim behaviour: decapsulate, try to open the ping, reply only if it opened. */
      const stationReplies = (ciphertext: Parameters<typeof kem.decaps>[1], sealed: Uint8Array) => {
        questions++
        return toyOpen(kem.decaps(sk, ciphertext), sealed) !== null
      }

      emit({
        title: 'Intercept a message',
        detail: 'You recorded one encrypted message earlier. You also have the public key, like everyone else.',
        tremor: 'calm',
        secret: markCells(truth, []),
      })

      // At position i, decryption yields 1 exactly when the secret number is at most h.
      const scale = 400
      const guess: number[] = []
      let replies = 0
      for (let row = 0; row < k; row++) {
        for (let i = 0; i < N; i++) {
          const m = new Uint8Array(messageBytes)
          m[i >> 3] = 1 << (i & 7)
          const ping = toySeal(kem.derive(m, sk.pkHash).key, 'ping')
          guess.push(searchSmall((h) => {
            const replied = stationReplies(probe(scale, row, i, 832 + scale * h + scale / 2), ping)
            if (replied) replies++
            return replied
          }))
          if (guess.length === 1 || guess.length % 16 === 0) {
            emit({
              title: guess.length === 1 ? 'Ask the first questions' : `Work out numbers ${guess.length - 15} to ${guess.length}`,
              detail: replies > 0
                ? `${plural(questions, 'question')}, ${plural(replies, 'reply', 'replies')}. Every reply, and every silence, narrows down a number.`
                : `${plural(questions, 'question')}, no replies at all. The station treats every doctored ciphertext the same way.`,
              tremor: replies > 0 ? 'tremor' : 'calm',
              secret: markCells(truth, guess),
            })
          }
        }
      }

      const text = readRecording(recording, pk, sk.pkHash, unflatten(guess))
      const right = countRight(markCells(truth, guess))
      emit({
        title: 'Open the recorded message',
        detail: text ? `Decrypted with the stolen key: “${text}”` : 'The guessed key opens nothing.',
        tremor: text ? 'quake' : 'calm',
        secret: markCells(truth, guess),
      })
      return {
        attackSucceeded: text !== null,
        headline: text ? 'Secret key recovered by asking politely' : 'The station gives nothing away',
        detail: text
          ? 'Every question looked like an ordinary failed message. The station answered them all.'
          : 'Tampered ciphertexts produce a key the attacker cannot predict, so no ping ever opens. Any matches in the grid are blind luck.',
        facts: [
          { label: 'Questions sent', value: questions.toLocaleString('en-GB') },
          { label: 'Replies received', value: replies.toLocaleString('en-GB') },
          { label: 'Secret recovered', value: text ? `${right} of 64` : `None (${right} of 64 by chance)` },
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
      why: 'Honest ciphertexts pass the check whether or not it exists. This test never sends a dishonest one.',
      run(subject) {
        const kem = createToyKem(subject.kem)
        const rng = new SeededRng('tamper-round-trip')
        for (let i = 0; i < 50; i++) {
          const { pk, sk } = kem.keygen(rng)
          const { c, key } = kem.encaps(pk, rng)
          if (!bytesEqual(key, kem.decaps(sk, c))) return fail(`Keys differ on run ${i + 1}.`)
        }
        return pass('50 out of 50 shared secrets match.')
      },
    },
    {
      id: 'random-garbage',
      name: 'Send random garbage',
      description: 'Decapsulate 50 random ciphertexts. None should give the honest key.',
      detects: false,
      why: 'So close. It does send bad input, but it only checks that the result is different. Garbage decrypts to a garbage message and so to a different key, with or without the check.',
      run(subject) {
        const kem = createToyKem(subject.kem)
        const rng = new SeededRng('tamper-garbage')
        const { pk, sk } = kem.keygen(rng)
        const honest = kem.encaps(pk, rng).key
        for (let i = 0; i < 50; i++) {
          const seed = rng.read(32)
          const poly = (j: number) => uniformPoly((block) => xof(96, 'garbage', seed, Uint8Array.of(j, block)), q)
          if (bytesEqual(honest, kem.decaps(sk, { u: [poly(0), poly(1)], v: poly(2) })))
            return fail(`Garbage ciphertext ${i + 1} produced the honest key.`)
        }
        return pass('50 random ciphertexts, 50 unrelated keys, no crashes.')
      },
    },
    {
      id: 'nudge-each',
      name: 'Nudge a real ciphertext',
      description: 'Change each of the 96 numbers in a valid ciphertext by one. The key must change every time.',
      detects: true,
      why: 'A tiny nudge still decrypts to the same message, so only the re-encryption check can notice it. Nudging every position matters: a check that compares half the ciphertext would pass if you only touched the other half.',
      run(subject) {
        const kem = createToyKem(subject.kem)
        const rng = new SeededRng('tamper-nudge')
        const { pk, sk } = kem.keygen(rng)
        const { c, key } = kem.encaps(pk, rng)
        let unnoticed = 0
        for (let at = 0; at < (k + 1) * N; at++) {
          const nudged = structuredClone(c)
          const poly = [...nudged.u, nudged.v][Math.floor(at / N)]!
          poly[at % N] = mod(poly[at % N]! + 1, q)
          if (bytesEqual(key, kem.decaps(sk, nudged))) unnoticed++
        }
        return unnoticed === 0
          ? pass('All 96 nudges were noticed.')
          : fail(`${unnoticed} of 96 tampered ciphertexts still gave the original key.`)
      },
    },
    {
      id: 'rejection-value',
      name: 'Check the rejection key itself',
      description: 'For a bad ciphertext, demand the exact pseudorandom key the specification prescribes.',
      detects: true,
      why: 'It tests the unhappy path against a precise expected value, not just “something different”. This is what a known-answer test for invalid ciphertexts does.',
      run(subject) {
        const kem = createToyKem(subject.kem)
        const rng = new SeededRng('tamper-reject')
        const { pk, sk } = kem.keygen(rng)
        const { c } = kem.encaps(pk, rng)
        const bad = { u: c.u, v: c.v.map((x, i) => (i === 0 ? mod(x + 1665, q) : x)) }
        return bytesEqual(kem.decaps(sk, bad), rejectionKey(sk.z, bad))
          ? pass('Bad ciphertext gave exactly the prescribed rejection key.')
          : fail('Bad ciphertext gave a key derived from attacker-influenced data.')
      },
    },
  ],
  fix: {
    text: 'Re-encrypt, compare the whole ciphertext in constant time, and return the rejection key on mismatch without saying so. FIPS 203 forbids returning the reject flag in any form. liboqs fixed its HQC code in 0.12.0; wolfSSL lists its fix in 5.9.2.',
    sources: ['fips203', 'liboqs', 'wolfssl'],
  },
  takeaway: 'Test the unhappy path with a precise expected answer. “It did not crash” is not a result.',
  sources: [
    { id: 'fips203', title: 'NIST FIPS 203, ML-KEM (13 August 2024), section 6.3', url: 'https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.203.pdf' },
    { id: 'fluhrer', title: 'S. Fluhrer, ePrint 2016/085', url: 'https://eprint.iacr.org/2016/085' },
    { id: 'liboqs', title: 'liboqs advisory GHSA-gpf4-vrrw-r8v7 (CVE-2024-54137)', url: 'https://github.com/open-quantum-safe/liboqs/security/advisories/GHSA-gpf4-vrrw-r8v7' },
    { id: 'wolfssl-cve', title: 'CVE-2026-6330', url: 'https://www.cve.org/CVERecord?id=CVE-2026-6330' },
    { id: 'wolfssl', title: 'wolfSSL security vulnerabilities list', url: 'https://www.wolfssl.com/docs/security-vulnerabilities/' },
  ],
}
