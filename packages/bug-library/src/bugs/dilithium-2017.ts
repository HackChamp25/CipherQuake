import {
  N, SeededRng, TOY_SIG, bytesEqual, centered, correctSigParts, createToySig, encodeVec, expandSigMatrix,
  maskFromSignature, mulMatVec, sampleChallenge, solveMod, subVec, type Poly, type Signature, type Vec,
} from '@cipherquake/toy-engine'
import { countRight, fail, markCells, pass, plural } from '../lab.ts'
import type { BugEntry } from '../types.ts'

const { q, l, gamma1 } = TOY_SIG

/** The bug: the first value is overwritten before it is used, so the second is used twice. */
export function unpackMaskOverwritten(bytes: Uint8Array): Poly {
  const y: Poly = []
  for (let i = 0; i < bytes.length; i += 3) {
    // ESLint spots this one. It is the exhibit, so it stays.
    // eslint-disable-next-line no-useless-assignment
    let t = bytes[i]! | ((bytes[i + 1]! & 15) << 8)
    t = (bytes[i + 1]! >> 4) | (bytes[i + 2]! << 4)
    y.push(gamma1 - t)
    y.push(gamma1 - t)
  }
  return y
}

/**
 * z = y + c*s with y[2j] = y[2j+1]. Subtracting neighbours cancels the mask and
 * leaves a linear equation in s. Three signatures give 48 equations in 32 unknowns.
 */
function solveForSecret(signatures: Signature[], which: number): number[] | null {
  const rows: number[][] = []
  const rhs: number[] = []
  for (const sig of signatures) {
    const c = sampleChallenge(sig.challenge)
    // Row i of the matrix "multiply by c": negative where the product wraps around.
    const row = (i: number) => Array.from({ length: N }, (_, j) => (i >= j ? c[i - j]! : -c[N + i - j]!))
    for (let i = 0; i < N; i += 2) {
      const [even, odd] = [row(i), row(i + 1)]
      rows.push(even.map((x, j) => x - odd[j]!))
      rhs.push(sig.z[which]![i]! - sig.z[which]![i + 1]!)
    }
  }
  return solveMod(rows, rhs, q)?.map((x) => centered(x, q)) ?? null
}

/** Written separately from the engine, straight from the definition: one bit at a time. */
function unpackMaskSlowly(bytes: Uint8Array): Poly {
  const bits = Array.from(bytes).flatMap((b) => Array.from({ length: 8 }, (_, i) => (b >> i) & 1))
  return Array.from({ length: N }, (_, i) =>
    gamma1 - bits.slice(12 * i, 12 * i + 12).reduce((sum, bit, j) => sum + bit * 2 ** j, 0))
}

export const dilithium2017: BugEntry = {
  id: 'dilithium-2017',
  title: 'The Original Dilithium Bug',
  tagline: 'Two lines in the wrong order, in the official submission.',
  year: 2017,
  when: 'Submitted 2017, disclosed 2 January 2018',
  affected: ['Both official Dilithium implementations submitted to NIST in 2017'],
  severity: { level: 'High', basis: 'The authors said it could easily be exploited to recover the secret key.' },
  summary:
    'Every signature hides the secret key behind fresh random numbers. A slip in the official code used each random number twice in a row. The signatures still verified perfectly, and gave the key away.',
  technical:
    'The mask sampler overwrote a variable before using it, so consecutive coefficients of y were equal. Subtracting neighbouring coefficients of z = y + cs cancels the mask and leaves linear equations in the secret s, solvable from a few signatures.',
  story: [
    {
      text: 'Dilithium, now standardised as ML-DSA, was submitted to NIST in 2017 with a reference implementation and an optimised AVX2 one. Both contained the same bug.',
      sources: ['bernstein'],
    },
    {
      text: 'On 2 January 2018 the CRYSTALS team thanked Peter Pessl for reporting it. In the function rej_gamma1m1, a variable was accidentally overwritten before being used, so pairs of consecutive coefficients shared the same randomness. The team said the submitted software “should not be used in any real application” and published a fix.',
      sources: ['announcement'],
    },
    {
      text: 'The submission included known-answer tests, and they passed. The AVX2 version began as a copy of the reference version, so both agreed on the same wrong answer.',
      sources: ['bernstein'],
    },
    {
      text: 'In June 2026 Daniel J. Bernstein showed that a similar slip in today’s ML-DSA would still pass typical tests, and could be exploited from two signatures in about a second on a laptop core.',
      sources: ['bernstein'],
    },
  ],
  code: {
    language: 'TypeScript, simplified',
    correct: {
      code: `// three random bytes hold two 12-bit masks
for (let i = 0; i < bytes.length; i += 3) {
  let t = first12Bits(bytes, i)
  y.push(GAMMA1 - t)
  t = second12Bits(bytes, i)
  y.push(GAMMA1 - t)
}`,
      highlight: [3, 4, 5, 6],
    },
    broken: {
      code: `// three random bytes hold two 12-bit masks
for (let i = 0; i < bytes.length; i += 3) {
  let t = first12Bits(bytes, i)
  t = second12Bits(bytes, i)
  y.push(GAMMA1 - t)
  y.push(GAMMA1 - t)
}`,
      highlight: [3, 4, 5, 6],
    },
    simple:
      'Read a number, write it down, read the next, write it down. The broken version reads two numbers first, forgets the first, then writes the second one twice. Same lines, wrong order.',
    technical:
      'The original sampled 20-bit candidates with rejection; the toy uses 12-bit values without rejection, as ML-DSA now does with 18 or 20 bits. The effect on y is the same AABBCC pattern. Verification only recomputes Az - ct, so it cannot see how y was made. ESLint’s no-useless-assignment rule flags our toy version; Bernstein reports that gcc 12 with -Wall -Wextra -Werror does not flag the original.',
  },
  mutation: {
    description: 'Overwrite the first mask value before using it, then use the second twice',
    file: 'toy-sig.ts',
    find: `    y.push(gamma1 - t)
    t = (bytes[i + 1]! >> 4) | (bytes[i + 2]! << 4)
`,
    replace: `    t = (bytes[i + 1]! >> 4) | (bytes[i + 2]! << 4)
    y.push(gamma1 - t)
`,
    apply: (s) => ({ ...s, sig: { ...s.sig, unpackMask: unpackMaskOverwritten } }),
  },
  demo: {
    setup:
      'The observatory signs its bulletins. Collect a few valid signatures, do some algebra, and see whether you can sign one of your own.',
    runLabel: 'Collect signatures',
    run(subject, seed, emit) {
      const rng = new SeededRng(`dilithium/${seed}`)
      const signer = createToySig(subject.sig)
      const { pk, sk } = signer.keygen(rng)
      const truth = sk.s1.flat()
      const signatures: Signature[] = []
      const collect = () => signatures.push(signer.sign(sk, `Bulletin ${signatures.length + 1}: all quiet`, rng))
      for (let i = 0; i < 3; i++) collect()

      emit({
        title: 'Collect three signed bulletins',
        detail: 'All three verify. Nothing looks wrong, because nothing about them is invalid.',
        tremor: 'calm',
        secret: markCells(truth, []),
      })

      emit({
        title: 'Subtract each number from its neighbour',
        detail: 'If neighbours share a mask, the mask cancels and only the secret is left. That gives 48 equations for each group of 32 unknowns.',
        tremor: 'calm',
        secret: markCells(truth, []),
      })

      const solveAll = () => Array.from({ length: l }, (_, i) => solveForSecret(signatures, i))
      let solved = solveAll()
      // Occasionally the equations are not independent. One or two more signatures settle it.
      while (solved.includes(null) && signatures.length < 5) {
        collect()
        solved = solveAll()
      }

      if (solved.includes(null)) {
        emit({
          title: 'Solve the equations',
          detail: `With ${plural(signatures.length, 'signature')} the equations contradict each other. The masks were independent, so nothing cancelled.`,
          tremor: 'calm',
          secret: markCells(truth, []),
        })
        return {
          attackSucceeded: false,
          headline: 'The equations have no solution',
          detail: 'Each number has its own fresh mask, so subtracting neighbours leaves random noise instead of the secret.',
          facts: [
            { label: 'Signatures used', value: String(signatures.length) },
            { label: 'Secret recovered', value: '0 of 64' },
            { label: 'Forgery accepted', value: 'No forgery possible' },
          ],
        }
      }

      const s1 = solved as Vec
      const cells = markCells(truth, s1.flat())
      emit({
        title: 'Solve the equations',
        detail: `School algebra on ${plural(signatures.length, 'signature')} gives one consistent answer.`,
        tremor: 'tremor',
        secret: cells,
      })

      // The toy public key contains all of t = A*s1 + s2, so s2 follows by subtraction.
      const s2 = subVec(pk.t, mulMatVec(expandSigMatrix(pk.rho), s1, q), q)
      const message = 'Bulletin 99: evacuate, and leave your valuables'
      const attacker = createToySig()
      const forged = attacker.sign({ s1, s2, K: rng.read(32), pk }, message, rng)
      const accepted = createToySig(correctSigParts).verify(pk, message, forged)
      emit({
        title: 'Sign a bulletin of your own',
        detail: accepted
          ? `“${message}” verifies under the observatory’s real public key.`
          : 'The forged signature is rejected.',
        tremor: accepted ? 'quake' : 'calm',
        secret: cells,
      })
      return {
        attackSucceeded: accepted,
        headline: accepted ? 'Forged signature accepted' : 'The forgery fails',
        detail: accepted
          ? 'The verifier used here is the correct one. It did its job: the forger really does hold a working key.'
          : 'The recovered numbers do not form a working key.',
        facts: [
          { label: 'Signatures used', value: String(signatures.length) },
          { label: 'Secret recovered', value: `${countRight(cells)} of 64` },
          { label: 'Forgery accepted', value: accepted ? 'Yes' : 'No' },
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
      why: 'The signatures really are valid. A mask can be terrible and the arithmetic still works out, so a verifier has nothing to object to.',
      run(subject) {
        const sig = createToySig(subject.sig)
        const rng = new SeededRng('dilithium-verify')
        const { pk, sk } = sig.keygen(rng)
        for (let i = 0; i < 50; i++)
          if (!sig.verify(pk, `m${i}`, sig.sign(sk, `m${i}`, rng))) return fail(`Signature ${i + 1} was rejected.`)
        return pass('50 out of 50 signatures verify.')
      },
    },
    {
      id: 'sibling-vectors',
      name: 'Compare with the optimised build',
      description: 'Check two builds of the same source produce identical signatures.',
      detects: false,
      why: 'This is what happened in 2017. The second build was a copy of the first, so they agree perfectly, and they are both wrong.',
      run(subject) {
        const [reference, optimised] = [createToySig(subject.sig), createToySig({ ...subject.sig })]
        const { sk } = reference.keygen(new SeededRng('dilithium-sibling'))
        for (let i = 0; i < 20; i++) {
          const a = reference.sign(sk, `m${i}`, new SeededRng(i))
          const b = optimised.sign(sk, `m${i}`, new SeededRng(i))
          if (!bytesEqual(a.challenge, b.challenge)) return fail(`Builds disagree on message ${i + 1}.`)
        }
        return pass('20 out of 20 signatures are identical across both builds.')
      },
    },
    {
      id: 'independent-vectors',
      name: 'Compare with an independent version',
      description: 'Check signatures against a slow version written separately from the definition.',
      detects: true,
      why: 'Someone writing from the specification is unlikely to make the same slip. Bernstein suggests exactly this: a separate, simple script to generate the expected answers.',
      run(subject) {
        const ours = createToySig(subject.sig)
        const independent = createToySig({ ...correctSigParts, unpackMask: unpackMaskSlowly })
        const { sk } = ours.keygen(new SeededRng('dilithium-independent'))
        for (let i = 0; i < 20; i++) {
          const a = ours.sign(sk, `m${i}`, new SeededRng(i))
          const b = independent.sign(sk, `m${i}`, new SeededRng(i))
          if (!bytesEqual(encodeVec(a.z), encodeVec(b.z)))
            return fail(`Signature ${i + 1} differs from the independent version.`)
        }
        return pass('20 out of 20 signatures match the independent version.')
      },
    },
    {
      id: 'neighbours',
      name: 'Look at neighbouring masks',
      description: 'Sign 20 messages with a known key, recover the masks, and count equal neighbours.',
      detects: true,
      why: 'It inspects the randomness instead of the result. Independent 12-bit neighbours match about once in 4,096 pairs. It is specific to this pattern, though: a repeat at a different distance would slip past.',
      run(subject) {
        const sig = createToySig(subject.sig)
        const rng = new SeededRng('dilithium-neighbours')
        const { sk } = sig.keygen(rng)
        let equal = 0
        let pairs = 0
        for (let i = 0; i < 20; i++)
          for (const y of maskFromSignature(sig.sign(sk, `m${i}`, rng), sk.s1))
            for (let j = 0; j < N; j += 2) {
              pairs++
              if (y[j] === y[j + 1]) equal++
            }
        return equal <= 5
          ? pass(`${equal} of ${pairs} neighbouring pairs match, as chance predicts.`)
          : fail(`${equal} of ${pairs} neighbouring pairs are identical.`)
      },
    },
  ],
  fix: {
    text: 'Use each value before reading the next. The more useful fix is to the testing: generate expected answers from an independent implementation of the specification, not from a sibling of the code under test.',
    sources: ['announcement', 'bernstein'],
  },
  takeaway: 'Two copies of the same mistake will always agree. Get your expected answers from somewhere else.',
  sources: [
    { id: 'announcement', title: 'CRYSTALS team, “OFFICIAL COMMENT: CRYSTALS-DILITHIUM”, pqc-forum (2 January 2018)', url: 'https://groups.google.com/a/list.nist.gov/g/pqc-forum/c/aWxC2ynJDLE/m/YOsMJ2ewAAAJ' },
    { id: 'bernstein', title: 'D. J. Bernstein, “Exploiting ML-DSA bugs” (1 June 2026), sections 3 and 4', url: 'https://cr.yp.to/papers/mldsa-20260601.pdf' },
  ],
}
