import { SeededRng, TOY_SIG, correctSigParts, createToySig, infinityNorm, isEncodable, type Vec } from '@cipherquake/toy-engine'
import { fail, pass } from '../lab.ts'
import type { BugEntry } from '../types.ts'

const { q, gamma1, beta, gamma1Exponent } = TOY_SIG
const LIMIT = gamma1 - beta

/** The bug: 2 << e instead of 1 << e. The limit doubles and nothing can ever reach it. */
export const responseTooLargeNever = (z: Vec): boolean => infinityNorm(z, q) >= (2 << gamma1Exponent) - beta

/** A key holder who keeps exactly the responses an honest signer must throw away. */
const keepOnlyForbidden = (z: Vec) => infinityNorm(z, q) >= LIMIT && isEncodable(z)

const withLargest = (value: number): Vec => {
  const z = Array.from({ length: TOY_SIG.l }, () => new Array<number>(32).fill(0))
  z[0]![0] = value
  return z
}

export const deadCheck: BugEntry = {
  id: 'dead-check',
  title: 'The Check That Never Ran',
  tagline: 'A guard on duty with a limit nobody can exceed.',
  year: 2026,
  when: 'Introduced January 2025, fixed 4 March 2026',
  affected: ['libcrux ML-DSA verifier'],
  severity: { level: 'Moderate', basis: 'It accepted signatures the standard says to reject. It did not let strangers forge signatures.' },
  summary:
    'A signature checker had a size limit that was accidentally doubled. The input format cannot even express numbers that large, so the check could never fail. It ran every time and did nothing.',
  technical:
    'The verifier compared the norm of z against 2γ₁ - β instead of γ₁ - β, because of 2 << e where 1 << e was meant. Decoded coefficients never exceed γ₁, so the condition was unsatisfiable. The signer used the right bound.',
  story: [
    {
      text: 'FIPS 204 tells an ML-DSA verifier to reject any signature whose response z is too large: its norm must be below γ₁ - β. The signer has to respect the same limit.',
      sources: ['fips204'],
    },
    {
      text: 'On 17 February 2026 Symbolic Software reported that libcrux’s verifier used a limit of 2γ₁ - β. Decoded values cannot exceed γ₁, so for all three ML-DSA parameter sets the check was dead code. They traced it to a commit from 7 January 2025.',
      sources: ['symbolic'],
    },
    {
      text: 'The fix was merged on 4 March 2026, crediting Nadim Kobeissi. It came with a new test: a signature whose z is over the limit.',
      sources: ['pr'],
    },
    {
      text: 'The reported impact is disagreement, not forgery. A misbehaving key holder could make signatures that libcrux accepts and other conforming verifiers reject. That matters for certificate chains, firmware checks and consensus systems. libcrux is promoted as formally verified, but this code was outside the verified part.',
      sources: ['symbolic', 'pr'],
    },
  ],
  code: {
    language: 'TypeScript, simplified',
    correct: {
      code: `const GAMMA1_EXPONENT = 11
const BETA = 12

// decoded values are never above 2048
function responseTooLarge(z) {
  // limit: 2048 - 12 = 2036
  return largest(z) >= (1 << GAMMA1_EXPONENT) - BETA
}`,
      highlight: [6, 7],
    },
    broken: {
      code: `const GAMMA1_EXPONENT = 11
const BETA = 12

// decoded values are never above 2048
function responseTooLarge(z) {
  // limit: 4096 - 12 = 4084
  return largest(z) >= (2 << GAMMA1_EXPONENT) - BETA
}`,
      highlight: [6, 7],
    },
    simple:
      'Picture a height limit on a tunnel. The sign should say 2 metres but says 4, and no vehicle on this road is taller than 2.1. The guard checks everyone, and everyone passes.',
    technical:
      'Shifting 2 instead of 1 doubles γ₁. Compilers and linters see a normal comparison: that it is unsatisfiable depends on the range of the decoder, which lives in another function. The toy’s numbers are smaller, but the relationship between the bounds is the same.',
  },
  mutation: {
    description: 'Double gamma1 in the verifier’s norm bound',
    file: 'toy-sig.ts',
    find: '(1 << TOY_SIG.gamma1Exponent) - beta',
    replace: '(2 << TOY_SIG.gamma1Exponent) - beta',
    apply: (s) => ({ ...s, sig: { ...s.sig, responseTooLarge: responseTooLargeNever } }),
  },
  demo: {
    setup:
      'Two stations must agree on every signed bulletin. The West station runs a known-good verifier. The East station runs the version you choose. You hold a valid key and intend to misbehave.',
    runLabel: 'Sign outside the rules',
    caveat: 'This is not a forgery. The attacker signs with their own key. What breaks is agreement between verifiers.',
    run(subject, seed, emit) {
      const rng = new SeededRng(`dead/${seed}`)
      const west = createToySig(correctSigParts)
      const east = createToySig(subject.sig)
      const { pk, sk } = west.keygen(rng)
      const verdict = (ok: boolean) => (ok ? 'accepts' : 'rejects')

      const honest = west.sign(sk, 'Bulletin 1: all quiet', rng)
      emit({
        title: 'Send an honest bulletin',
        detail: `Largest number in the signature: ${infinityNorm(honest.z, q)}, under the limit of ${LIMIT}. West ${verdict(west.verify(pk, 'Bulletin 1: all quiet', honest))}, East ${verdict(east.verify(pk, 'Bulletin 1: all quiet', honest))}.`,
        tremor: 'calm',
      })

      const message = 'Bulletin 2: sector 9 is safe'
      const rogue = west.sign(sk, message, rng, { acceptResponse: keepOnlyForbidden })
      const size = infinityNorm(rogue.z, q)
      emit({
        title: 'Sign without the size rule',
        detail: `Your signer keeps what an honest one throws away. After ${rogue.attempts} ${rogue.attempts === 1 ? 'attempt' : 'attempts'} it has a signature whose largest number is ${size}, over the limit of ${LIMIT}.`,
        tremor: 'tremor',
      })

      const westSays = west.verify(pk, message, rogue)
      const eastSays = east.verify(pk, message, rogue)
      const split = westSays !== eastSays
      emit({
        title: 'Send it to both stations',
        detail: `West ${verdict(westSays)} it. East ${verdict(eastSays)} it.`,
        tremor: split ? 'quake' : 'calm',
      })
      return {
        attackSucceeded: split,
        headline: split ? 'The stations disagree' : 'Both stations reject it',
        detail: split
          ? `East evacuates nobody, West calls it invalid, and both think they followed the standard. East’s check compared ${size} with 4,084 and saw no problem.`
          : 'The size check fires at both stations, so the rule-breaking signature goes nowhere.',
        facts: [
          { label: 'Largest number', value: String(size) },
          { label: 'West’s verdict', value: westSays ? 'Accepted' : 'Rejected' },
          { label: 'East’s verdict', value: eastSays ? 'Accepted' : 'Rejected' },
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
      why: 'An honest signer never produces an oversized response, so the check has nothing to do. A check that does nothing looks identical.',
      run(subject) {
        const sig = createToySig(subject.sig)
        const rng = new SeededRng('dead-verify')
        const { pk, sk } = sig.keygen(rng)
        for (let i = 0; i < 50; i++)
          if (!sig.verify(pk, `m${i}`, sig.sign(sk, `m${i}`, rng))) return fail(`Signature ${i + 1} was rejected.`)
        return pass('50 out of 50 signatures verify.')
      },
    },
    {
      id: 'corrupt',
      name: 'Corrupt the signatures',
      description: 'Change one number in each of 50 signatures. All must be rejected.',
      detects: false,
      why: 'They are rejected, but by a different check: the hash no longer matches. The test goes green without ever touching the size limit.',
      run(subject) {
        const sig = createToySig(subject.sig)
        const rng = new SeededRng('dead-corrupt')
        const { pk, sk } = sig.keygen(rng)
        for (let i = 0; i < 50; i++) {
          const s = sig.sign(sk, `m${i}`, rng)
          s.z[i % 2]![i % 32]! += s.z[i % 2]![i % 32]! > 0 ? -900 : 900
          if (sig.verify(pk, `m${i}`, s)) return fail(`Corrupted signature ${i + 1} was accepted.`)
        }
        return pass('50 out of 50 corrupted signatures are rejected.')
      },
    },
    {
      id: 'absurd-size',
      name: 'Send an absurdly large response',
      description: 'Put 5,000 into the response. It must be rejected.',
      detects: false,
      why: 'Rejected, but by the decoder: 5,000 does not fit the format. The size check never gets a say. To test a limit you have to stand right next to it.',
      run(subject) {
        const sig = createToySig(subject.sig)
        const rng = new SeededRng('dead-absurd')
        const { pk, sk } = sig.keygen(rng)
        const s = sig.sign(sk, 'm', rng)
        s.z[0]![0] = 5000
        return sig.verify(pk, 'm', s) ? fail('Oversized response was accepted.') : pass('Response of 5,000 is rejected.')
      },
    },
    {
      id: 'just-over',
      name: 'Send a response just over the limit',
      description: 'Build a signature that is valid in every way except size. It must be rejected.',
      detects: true,
      why: 'Every other check passes, so only the size limit can stop it. The libcrux fix added a test like this. Building the input takes a deliberately misbehaving signer, which is why it is easy to skip.',
      run(subject) {
        const sig = createToySig(subject.sig)
        const rng = new SeededRng('dead-over')
        const { pk, sk } = sig.keygen(rng)
        const s = sig.sign(sk, 'm', rng, { acceptResponse: keepOnlyForbidden })
        const size = infinityNorm(s.z, q)
        return sig.verify(pk, 'm', s)
          ? fail(`Accepted a response of ${size}. The limit is ${LIMIT}.`)
          : pass(`Rejected a response of ${size}. The limit is ${LIMIT}.`)
      },
    },
    {
      id: 'can-it-fire',
      name: 'Ask whether the check can ever fail',
      description: 'Give the size check its boundary values and the largest number the format allows.',
      detects: true,
      why: 'It tests the guard directly instead of the whole tunnel. If no legal input can trigger a check, the check is dead.',
      run({ sig }) {
        if (sig.responseTooLarge(withLargest(LIMIT - 1))) return fail(`${LIMIT - 1} is allowed but was refused.`)
        for (const value of [LIMIT, gamma1])
          if (!sig.responseTooLarge(withLargest(value))) return fail(`${value} is over the limit, and the check let it through.`)
        return pass(`${LIMIT - 1} is allowed; ${LIMIT} and ${gamma1} are refused.`)
      },
    },
  ],
  fix: {
    text: 'Write 1 << e. Better still, define the bound once and use it in both signer and verifier. And give every security check at least one test that makes it fail.',
    sources: ['pr'],
  },
  takeaway: 'If you have never seen a check fail, you do not know that it works.',
  sources: [
    { id: 'fips204', title: 'NIST FIPS 204, ML-DSA (13 August 2024), algorithms 7 and 8', url: 'https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.204.pdf' },
    { id: 'symbolic', title: 'Symbolic Software, “Even More Bugs in CE Labs’ libcrux: ML-DSA” (17 February 2026)', url: 'https://symbolic.software/blog/2026-02-17-ce-labs-mldsa/' },
    { id: 'pr', title: 'libcrux pull request 1347', url: 'https://github.com/celabshq/libcrux/pull/1347' },
  ],
}
