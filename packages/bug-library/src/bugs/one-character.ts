import {
  SeededRng, bytesEqual, createToyHint, encodeHinted, type HintedPublicKey, type HintedSignature, type SigSecretKey, type ToyHint,
} from '@cipherquake/toy-engine'
import { fail, pass } from '../lab.ts'
import type { BugEntry } from '../types.ts'

/** The bug: <= instead of <. */
const hintsNotDecreasing = (hints: number[]): boolean => hints.every((h, i) => i === 0 || hints[i - 1]! <= h)

/** About one signature in ten needs no hints. Sign until there is something to repeat. */
function signWithHints(scheme: ToyHint, sk: SigSecretKey, message: string, rng: SeededRng, atLeast = 1): HintedSignature {
  for (;;) {
    const s = scheme.sign(sk, message, rng)
    if (s.hints.length >= atLeast) return s
  }
}
const repeatFirst = (s: HintedSignature): HintedSignature => ({ ...s, hints: [s.hints[0]!, ...s.hints] })
const list = (hints: number[]) => hints.join(', ')

export const oneCharacter: BugEntry = {
  id: 'one-character',
  title: 'One Character Too Many',
  tagline: 'A repair that broke the thing next to it.',
  year: 2026,
  when: 'Introduced February 2025, fixed 27 January 2026',
  affected: ['The ml-dsa crate for Rust (RustCrypto), 0.0.4 to before 0.1.0-rc.4'],
  severity: { level: 'Moderate', basis: 'CVE-2026-24850 is scored 5.3 (Medium). Nobody could sign a new message with it.' },
  summary:
    'Part of a signature is a list of positions that must go up: 3, 17, 40. A change meant to follow the standard more closely replaced “less than” with “less than or equal”, so 3, 3, 17, 40 was fine too. One signature could now be written in several valid ways.',
  technical:
    'FIPS 204 requires strictly increasing hint indices when a signature is decoded. A non-strict comparison accepts duplicates, which decode to the same hint vector. Signatures become malleable: anyone can derive a second valid encoding from the first.',
  story: [
    {
      text: 'ML-DSA signatures carry “hints”, a short list of positions where the checker must correct its rounding. The standard demands that they strictly increase, so that each signature has exactly one valid form.',
      sources: ['fips204'],
    },
    {
      text: 'RustCrypto’s code did this correctly at first. In February 2025 a change titled “Make ML-DSA signature decoding follow the spec” turned < into <= in one helper function. The advisory calls it a regression.',
      sources: ['advisory', 'change'],
    },
    {
      text: 'Oren Yomtov of Fireblocks reported it. The proof of concept used Wycheproof, a public collection of awkward test cases that already included a repeated hint. The fix came out on 27 January 2026, and the project now passes that full set.',
      sources: ['advisory', 'fix'],
    },
    {
      text: 'You could not forge a message with this. The harm is to systems that treat a signature as a unique ID, for example to spot a payment or an order they have already handled.',
      sources: ['advisory'],
    },
  ],
  code: {
    language: 'TypeScript, simplified',
    correct: {
      code: `// each position must be larger than the last
function hintsInOrder(hints) {
  return hints.every((h, i) =>
    i === 0 || hints[i - 1] < h)
}`,
      highlight: [4],
    },
    broken: {
      code: `// each position must be larger than the last
function hintsInOrder(hints) {
  return hints.every((h, i) =>
    i === 0 || hints[i - 1] <= h)
}`,
      highlight: [4],
    },
    simple:
      'A cloakroom accepts ticket “17”. If it also accepts “017” and remembers used tickets by how they are written, you can collect the same coat twice. The ticket is genuine both times.',
    technical:
      'Repeating an index sets the same hint bit twice, so the mathematical signature is unchanged and only its bytes differ. The toy keeps ML-DSA’s compressed public key and hints, with 64 positions instead of 1,024 or more.',
  },
  mutation: {
    description: 'Allow repeated hint positions in a signature',
    file: 'toy-hint.ts',
    find: 'hints[i - 1]! < h)',
    replace: 'hints[i - 1]! <= h)',
    apply: (s) => ({ ...s, hint: { hintsInOrder: hintsNotDecreasing } }),
  },
  demo: {
    setup:
      'A depot releases supplies when it receives a signed order. To avoid releasing twice, it remembers the bytes of every signature it has accepted. You captured one genuine order and want it carried out again.',
    runLabel: 'Replay the order',
    caveat: 'You cannot change what the order says. Its signature protects the message in both versions.',
    run(subject, seed, emit) {
      const rng = new SeededRng(`one-character/${seed}`)
      const scheme = createToyHint(subject.hint)
      const { pk, sk } = scheme.keygen(rng)
      const order = 'Release 100 blankets to the harbour'
      const seen: Uint8Array[] = []
      let released = 0

      const depot = (key: HintedPublicKey, signature: HintedSignature): 'released' | 'already handled' | 'invalid signature' => {
        if (!scheme.verify(key, order, signature)) return 'invalid signature'
        const written = encodeHinted(signature)
        if (seen.some((s) => bytesEqual(s, written))) return 'already handled'
        seen.push(written)
        released += 100
        return 'released'
      }

      const genuine = signWithHints(scheme, sk, order, rng)
      emit({
        title: 'The genuine order arrives',
        detail: `“${order}.” Its hints are ${list(genuine.hints)}. The depot answers: ${depot(pk, genuine)}.`,
        tremor: 'calm',
      })
      emit({
        title: 'Send an exact copy',
        detail: `The depot recognises the signature and answers: ${depot(pk, genuine)}.`,
        tremor: 'calm',
      })
      const respelled = repeatFirst(genuine)
      const answer = depot(pk, respelled)
      const again = answer === 'released'
      emit({
        title: 'Write one hint twice',
        detail: `Now the hints are ${list(respelled.hints)}. The depot answers: ${answer}.`,
        tremor: again ? 'quake' : 'calm',
      })
      return {
        attackSucceeded: again,
        headline: again ? 'One order, carried out twice' : 'The copy is refused',
        detail: again
          ? 'The signature is genuine, and so is the order. It just looked new, because it was spelled differently.'
          : 'There is only one valid way to write this signature, and the depot has already seen it.',
        facts: [
          { label: 'Orders signed', value: '1' },
          { label: 'Blankets released', value: String(released) },
          { label: 'Respelled signature', value: again ? 'Accepted as new' : 'Refused' },
        ],
      }
    },
  },
  tests: [
    {
      id: 'sign-verify',
      name: 'Sign, then verify',
      description: 'Sign 50 messages and check every signature is accepted.',
      detects: false,
      why: 'An honest signer never repeats a position. Accepting too much is invisible when you only send good input.',
      run(subject) {
        const scheme = createToyHint(subject.hint)
        const rng = new SeededRng('one-verify')
        const { pk, sk } = scheme.keygen(rng)
        for (let i = 0; i < 50; i++)
          if (!scheme.verify(pk, `m${i}`, scheme.sign(sk, `m${i}`, rng))) return fail(`Signature ${i + 1} was rejected.`)
        return pass('50 out of 50 signatures verify.')
      },
    },
    {
      id: 'wrong-order',
      name: 'Put the hints in the wrong order',
      description: 'Reverse the hint list of 20 signatures. All must be rejected.',
      detects: false,
      why: 'So close. It tests the right rule and proves that the check runs. But “goes down” and “stays the same” are different mistakes, and only one of them was let in.',
      run(subject) {
        const scheme = createToyHint(subject.hint)
        const rng = new SeededRng('one-order')
        const { pk, sk } = scheme.keygen(rng)
        for (let i = 0; i < 20; i++) {
          const s = signWithHints(scheme, sk, `m${i}`, rng, 2)
          if (scheme.verify(pk, `m${i}`, { ...s, hints: s.hints.toReversed() })) return fail(`Reversed list ${i + 1} was accepted.`)
        }
        return pass('20 out of 20 reversed lists are rejected.')
      },
    },
    {
      id: 'repeat-hint',
      name: 'Repeat a hint',
      description: 'Write the first hint of 20 signatures twice. All must be rejected.',
      detects: true,
      why: 'This is the kind of case Wycheproof collects: input that is almost right. You do not have to invent such cases yourself. Run the public collections.',
      run(subject) {
        const scheme = createToyHint(subject.hint)
        const rng = new SeededRng('one-repeat')
        const { pk, sk } = scheme.keygen(rng)
        let accepted = 0
        for (let i = 0; i < 20; i++)
          if (scheme.verify(pk, `m${i}`, repeatFirst(signWithHints(scheme, sk, `m${i}`, rng)))) accepted++
        return accepted === 0
          ? pass('20 out of 20 repeated hints are rejected.')
          : fail(`${accepted} of 20 signatures were accepted with a repeated hint.`)
      },
    },
    {
      id: 'three-cases',
      name: 'Test up, down and equal',
      description: 'Ask the order check about 3 then 4, 4 then 3, and 3 then 3.',
      detects: true,
      why: 'Every comparison has three cases, and the one people forget is equal. Three lines of test would have caught a one-character mistake.',
      run({ hint }) {
        if (!hint.hintsInOrder([3, 4])) return fail('3 then 4 was refused.')
        if (hint.hintsInOrder([4, 3])) return fail('4 then 3 was allowed.')
        if (hint.hintsInOrder([3, 3])) return fail('3 then 3 was allowed.')
        return pass('Only 3 then 4 is allowed.')
      },
    },
  ],
  fix: {
    text: 'Change <= back to <. The project’s fix was checked against the full Wycheproof verification tests. If you build on signatures, do not use their bytes as an ID. Identify the message instead.',
    sources: ['fix', 'advisory'],
  },
  takeaway: 'Repairs need tests too. For every comparison, test less, equal and more.',
  sources: [
    { id: 'fips204', title: 'NIST FIPS 204, ML-DSA (13 August 2024), algorithm 21', url: 'https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.204.pdf' },
    { id: 'advisory', title: 'RustCrypto advisory GHSA-5x2r-hc65-25f9 (CVE-2026-24850)', url: 'https://github.com/RustCrypto/signatures/security/advisories/GHSA-5x2r-hc65-25f9' },
    { id: 'change', title: 'RustCrypto commit b01c3b7, the change that introduced it', url: 'https://github.com/RustCrypto/signatures/commit/b01c3b73dd08d0094e089aa234f78b6089ec1f38' },
    { id: 'fix', title: 'RustCrypto commit 4009614, the fix', url: 'https://github.com/RustCrypto/signatures/commit/400961412be2e2ab787942cf30e0a9b66b37a54a' },
  ],
}
