import {
  Meter, N, SeededRng, TOY_KEM, bytesEqual, createToyKem, type KemCiphertext,
} from '@cipherquake/toy-engine'
import {
  countRight, fail, flatSecret, markCells, pass, plural, probe, readRecording, recordMessage, searchSmall, unflatten,
} from '../lab.ts'
import type { BugEntry } from '../types.ts'

const { q, k } = TOY_KEM

/** The bug: textbook rounding, with a division whose numerator is secret. */
export function toMessageBitWithDivision(coefficient: number, meter: Meter): number {
  return meter.divideSecret(2 * coefficient + 1664, q) & 1
}

/** Fast throwaway noise for simulated measurements. Never used for keys. */
function noiseSource(seed: number) {
  let state = seed >>> 0
  const uniform = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), state | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
  return () => Math.sqrt(-2 * Math.log(1 - uniform())) * Math.cos(2 * Math.PI * uniform())
}

const TRACES = 900
const NOISE_CYCLES = 5
const REST_OF_DECAPS = 48_000

export const kyberslash: BugEntry = {
  id: 'kyberslash',
  title: 'KyberSlash',
  tagline: 'A division sign that told the time, and the time told the key.',
  year: 2023,
  when: 'Patched December 2023',
  affected: ['Official Kyber reference code', 'Many libraries derived from it'],
  severity: { level: 'High', basis: 'Full secret-key recovery was demonstrated on real devices.' },
  summary:
    'Kyber decryption divided a secret number by a public one. On some processors, division takes longer for bigger numbers. Time enough decryptions and the secret key falls out.',
  technical:
    'Rounding each decrypted coefficient to a message bit used an integer division with a secret numerator. Where the compiler emits a variable-latency division, decapsulation time depends on the coefficient, which gives a chosen-ciphertext attacker a plaintext-checking oracle.',
  story: [
    {
      text: 'In 2017 the original Kyber paper described its software as running in constant time. The reference code nevertheless contained divisions by 3329 with secret numerators, and kept them for more than six years.',
      sources: ['bugs-happen', 'faq'],
    },
    {
      text: 'Goutam Tamvada, Karthikeyan Bhargavan and Franziskus Kiefer noticed the problem while writing a formally verified Kyber in Rust, and told the maintainer. The reference code was patched on 1 December 2023. Daniel J. Bernstein found it independently and announced it publicly on 15 December.',
      sources: ['papers'],
    },
    {
      text: 'On 30 December 2023 Prasanna Ravi and Matthias Kannwischer announced further secret divisions, now called KyberSlash2. The same day Bernstein posted a demo that recovered complete secret keys from timings on a Raspberry Pi 2 in two experiments out of three.',
      sources: ['papers'],
    },
    {
      text: 'The joint paper reports reliable key recovery within minutes for KyberSlash2 and a few hours for KyberSlash1, on a Raspberry Pi 2 and an Arm Cortex-M4. Most Kyber implementations tracked by the project issued patches.',
      sources: ['papers', 'bugs-happen'],
    },
  ],
  code: {
    language: 'TypeScript, simplified',
    correct: {
      code: `// coefficient is SECRET, in [0, 3329)
function toMessageBit(coefficient) {
  const n = 2 * coefficient + 1664
  // 315 / 2^20 is close enough to 1 / 3329
  // to give the same answer for every input
  return ((n * 315) >> 20) & 1
}`,
      highlight: [4, 5, 6],
    },
    broken: {
      code: `// coefficient is SECRET, in [0, 3329)
function toMessageBit(coefficient) {
  const n = 2 * coefficient + 1664
  // correct answer, but how long it takes
  // can depend on n, and n is secret
  return Math.floor(n / 3329) & 1
}`,
      highlight: [4, 5, 6],
    },
    simple:
      'Both versions give the same answer every single time. The broken one uses division, and some processors divide small numbers faster than large ones. So the stopwatch learns something about the secret, even though the answer is right.',
    technical:
      'The fix replaces division by q with multiplication by a precomputed reciprocal and a shift. The constants here are for the toy and are checked exhaustively over [0, q). Whether the original compiles to a DIV depends on compiler, flags and target, which is why reading the source was not enough to settle it.',
  },
  mutation: {
    description: 'Round message bits with a secret-dependent division',
    file: 'toy-kem.ts',
    find: 'return meter.multiplyShift(numerator, 315, 20) & 1',
    replace: 'return meter.divideSecret(numerator, q) & 1',
    apply: (s) => ({ ...s, kem: { ...s.kem, toMessageBit: toMessageBitWithDivision } }),
  },
  demo: {
    setup:
      'You can send the station ciphertexts and time how long it takes to process each one. You never see an answer. Recover its 64 secret numbers from timing alone.',
    runLabel: 'Start timing',
    caveat:
      'Simulated clock. Browsers blur their timers and hide which machine instructions run, so real division timing cannot be measured here. We use an invented cost model (a division costs 2 more cycles per extra bit in the numerator) plus random noise. The attack is real; the stopwatch is not.',
    run(subject, seed, emit) {
      const rng = new SeededRng(`kyberslash/${seed}`)
      const kem = createToyKem(subject.kem)
      const { pk, sk } = kem.keygen(rng)
      const recording = recordMessage(pk, rng, 'Night shift door code: 4417')
      const truth = flatSecret(sk)
      const noise = noiseSource(Math.floor(rng.float() * 2 ** 32))
      let timings = 0

      // The station's work is identical for identical input, so run it once
      // and draw the noise of each repeated measurement separately.
      const averageTime = (c: KemCiphertext) => {
        const meter = new Meter()
        kem.decaps(sk, c, meter)
        let total = 0
        for (let i = 0; i < TRACES; i++) total += REST_OF_DECAPS + meter.cycles + NOISE_CYCLES * noise()
        timings += TRACES
        return total / TRACES
      }

      emit({
        title: 'Intercept a message',
        detail: 'You recorded one encrypted message earlier. Without the key it is noise.',
        tremor: 'calm',
        secret: markCells(truth, []),
      })

      // Numerators cross 4096, and gain a bit, exactly when the coefficient reaches 1216.
      const scale = 200
      const guess: number[] = []
      let signalTotal = 0
      for (let row = 0; row < k; row++) {
        for (let i = 0; i < N; i++) {
          const fast = averageTime(probe(scale, row, i, 600))
          const slow = averageTime(probe(scale, row, i, 1700))
          const signal = slow - fast
          signalTotal += signal
          if (row === 0 && i === 7 && Math.abs(signalTotal / 8) < 0.5) {
            emit({
              title: 'Compare fast and slow inputs',
              detail: `Average difference after ${plural(timings, 'timing')}: ${Math.abs(signalTotal / 8).toFixed(2)} cycles. That is just noise. Every input takes the same time.`,
              tremor: 'calm',
              secret: markCells(truth, []),
            })
            return {
              attackSucceeded: false,
              headline: 'The needle stays flat',
              detail: 'Multiplication costs the same for every input, so there is nothing to measure. The attacker gives up with zero of 64 numbers.',
              facts: [
                { label: 'Timings taken', value: timings.toLocaleString('en-GB') },
                { label: 'Timing signal', value: `${Math.abs(signalTotal / 8).toFixed(2)} cycles` },
                { label: 'Secret recovered', value: '0 of 64' },
              ],
            }
          }
          const middle = (fast + slow) / 2
          guess.push(searchSmall((h) => averageTime(probe(scale, row, i, 1216 + scale * h + scale / 2)) > middle))
          if (guess.length === 1) {
            emit({
              title: 'Find a signal',
              detail: `Inputs chosen to make one numerator larger take ${signal.toFixed(1)} cycles longer on average. That gap is the whole attack.`,
              tremor: 'tremor',
              secret: markCells(truth, guess),
            })
          } else if (guess.length % 16 === 0) {
            emit({
              title: `Read off numbers ${guess.length - 15} to ${guess.length}`,
              detail: `${plural(timings, 'timing')} so far. Each number needs a handful of questions: does this input land on the slow side or the fast side?`,
              tremor: 'tremor',
              secret: markCells(truth, guess),
            })
          }
        }
      }

      const text = readRecording(recording, pk, sk.pkHash, unflatten(guess))
      const right = countRight(markCells(truth, guess))
      emit({
        title: 'Open the recorded message',
        detail: text ? `Decrypted with the stolen key: “${text}”` : 'The recovered key does not open it.',
        tremor: text ? 'quake' : 'tremor',
        secret: markCells(truth, guess),
      })
      return {
        attackSucceeded: text !== null,
        headline: text ? 'Secret key recovered by stopwatch' : 'The recovered key does not work',
        detail: text
          ? 'The station never returned a wrong answer or an error. Its tamper check worked too, but the leak happens before that check runs.'
          : 'Too much noise this time.',
        facts: [
          { label: 'Timings taken', value: timings.toLocaleString('en-GB') },
          { label: 'Timing signal', value: `${(signalTotal / 64).toFixed(2)} cycles` },
          { label: 'Secret recovered', value: `${right} of 64` },
        ],
      }
    },
  },
  tests: [
    {
      id: 'every-input',
      name: 'Check every possible input',
      description: 'Try all 3,329 coefficients and compare with textbook rounding.',
      detects: false,
      why: 'Exhaustive, and still blind. The broken code gives the right answer for every input. This test looks at answers, and the bug is in how long they take.',
      run({ kem }) {
        for (let t = 0; t < q; t++) {
          const expected = t > q / 4 && t < (3 * q) / 4 ? 1 : 0
          if (kem.toMessageBit(t, new Meter()) !== expected) return fail(`Wrong bit for coefficient ${t}.`)
        }
        return pass('All 3,329 answers are correct.')
      },
    },
    {
      id: 'round-trip',
      name: 'Encrypt, then decrypt',
      description: 'Make 50 keys and check both sides always agree on the shared secret.',
      detects: false,
      why: 'Both sides agree, because nothing is computed incorrectly. Functional tests cannot see a timing leak.',
      run(subject) {
        const kem = createToyKem(subject.kem)
        const rng = new SeededRng('kyberslash-round-trip')
        for (let i = 0; i < 50; i++) {
          const { pk, sk } = kem.keygen(rng)
          const { c, key } = kem.encaps(pk, rng)
          if (!bytesEqual(key, kem.decaps(sk, c))) return fail(`Keys differ on run ${i + 1}.`)
        }
        return pass('50 out of 50 shared secrets match.')
      },
    },
    {
      id: 'secret-operands',
      name: 'Flag divisions on secret data',
      description: 'Mark secrets, run one decapsulation, and report any division that touches them.',
      detects: true,
      why: 'It ignores the stopwatch and asks a stricter question: does a secret ever reach an instruction whose timing may vary? The KyberSlash team patched Valgrind to do this for real binaries.',
      run(subject) {
        const kem = createToyKem(subject.kem)
        const rng = new SeededRng('kyberslash-operands')
        const { pk, sk } = kem.keygen(rng)
        const meter = new Meter()
        kem.decaps(sk, kem.encaps(pk, rng).c, meter)
        return meter.secretDivisions === 0
          ? pass('No division touches secret data.')
          : fail(`${plural(meter.secretDivisions, 'division')} with a secret numerator in one decapsulation.`)
      },
    },
    {
      id: 'same-cost',
      name: 'Compare the cost of every input',
      description: 'Count simulated cycles for all 3,329 coefficients. They should all match.',
      detects: true,
      why: 'It measures cost instead of correctness. In the simulator this is exact. On real hardware you would need many measurements, and a clean result on one CPU says little about the next one.',
      run({ kem }) {
        const costs = new Set<number>()
        for (let t = 0; t < q; t++) {
          const meter = new Meter()
          kem.toMessageBit(t, meter)
          costs.add(meter.cycles)
        }
        return costs.size === 1
          ? pass(`Every input costs ${[...costs][0]} simulated cycles.`)
          : fail(`Cost depends on the secret: ${[...costs].sort((a, b) => a - b).join(', ')} simulated cycles.`)
      },
    },
  ],
  fix: {
    text: 'Replace division by the public constant with a multiplication and a shift, everywhere a secret can reach it. The reference code did this for the first division on 1 December 2023 and for the compression functions on 30 December. Some processors also have variable-time multiplication, so “no divisions” is necessary, not sufficient.',
    sources: ['papers', 'patch-2', 'faq'],
  },
  takeaway: 'A correct answer can still leak. Test what the code does, not only what it returns.',
  sources: [
    { id: 'papers', title: 'KyberSlash: papers and timeline', url: 'https://kyberslash.cr.yp.to/papers.html' },
    { id: 'faq', title: 'KyberSlash: FAQ', url: 'https://kyberslash.cr.yp.to/faq.html' },
    { id: 'bugs-happen', title: 'D. J. Bernstein, “Bugs happen” (4 July 2026)', url: 'https://blog.cr.yp.to/20260704-bugs.html' },
    { id: 'patch-2', title: 'pq-crystals/kyber commit 11d00ff (30 December 2023)', url: 'https://github.com/pq-crystals/kyber/commit/11d00ff1f2' },
  ],
}
