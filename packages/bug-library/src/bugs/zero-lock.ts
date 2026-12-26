import {
  SeededRng, bytesEqual, createToyHybrid, createToyKem, encodePoint, isOnCurve, mixSecrets, multiplyPoint, toyOpen, toySeal,
  type HybridOffer, type HybridReply, type Point,
} from '@cipherquake/toy-engine'
import { fail, pass } from '../lab.ts'
import type { BugEntry } from '../types.ts'

/** The bug: no question asked when the result is zero. */
const shareAnything = (secret: number, theirs: Point): Uint8Array => {
  if (!isOnCurve(theirs)) throw new Error('Point is not on the curve')
  return encodePoint(multiplyPoint(secret, theirs))
}

const attempt = <T>(action: () => T): T | null => {
  try { return action() } catch { return null }
}

export const zeroLock: BugEntry = {
  id: 'zero-lock',
  title: 'The Lock That Was Zero',
  tagline: 'Two locks on the door, and a polite way to skip one.',
  year: 2026,
  when: 'Fixed 21 August 2026, disclosed September 2026',
  affected: ['Russh, an SSH library for Rust, before 0.63.0'],
  severity: { level: 'Moderate', basis: 'CVE-2026-102824 is scored 4.3 (Medium). The post-quantum half still protected the connection.' },
  summary:
    'A hybrid connection mixes an old lock and a new one, so an attacker has to break both. This one accepted a row of zeros as the other side’s half of the old lock. Anything times zero is zero, so that lock was always open.',
  technical:
    'The mlkem768x25519 key exchange did not reject an all-zero X25519 public key. The classical share then becomes zero for any private key, and the combined secret depends on ML-KEM alone, without either side noticing.',
  story: [
    {
      text: 'Hybrid key exchange is insurance. If the new post-quantum method turns out to be weak, the old elliptic curve still protects you, and the other way round.',
      sources: ['advisory'],
    },
    {
      text: 'On this curve a few special values, including zero, wipe out your secret: whatever you multiply them by, the answer is zero. The standard for X25519 describes the danger and lets programs check for an all-zero result and stop.',
      sources: ['rfc7748'],
    },
    {
      text: 'On 22 July 2026 Russh added a check for zero to its ordinary X25519 code. The hybrid code next door had the same calculation, and did not get the check.',
      sources: ['advisory'],
    },
    {
      text: 'Version 0.63.0, released on 21 August 2026, checks in both places. It looks at the result instead of the input, which catches the other special values too. The bug was published as CVE-2026-102824 on 29 September.',
      sources: ['commit', 'cve'],
    },
  ],
  code: {
    language: 'TypeScript, simplified',
    correct: {
      code: `function hybridKey(mine, theirs, latticeSecret) {
  const curveSecret = multiply(mine, theirs)

  if (isAllZero(curveSecret))
    throw new Error('The other side sent a zero')
  return hash(latticeSecret, curveSecret)
}`,
      highlight: [4, 5],
    },
    broken: {
      code: `function hybridKey(mine, theirs, latticeSecret) {
  const curveSecret = multiply(mine, theirs)

  // zero is accepted

  return hash(latticeSecret, curveSecret)
}`,
      highlight: [4],
    },
    simple:
      'Two people each add a secret ingredient to a recipe, so nobody can copy it. One day someone hands over an empty jar. If the cook does not look inside, the dish is made with one secret instead of two, and nobody can taste the difference.',
    technical:
      'The toy curve has prime order, so its only special value is the point at infinity, sent here as zeros. X25519 has several low-order inputs that all give zero. Checking the output covers every one of them.',
  },
  mutation: {
    description: 'Accept a zero from the other side of the curve exchange',
    file: 'toy-hybrid.ts',
    find: "  if (shared === null) throw new Error('The other side sent a zero')\n",
    replace: '',
    apply: (s) => ({ ...s, hybrid: { curveShare: shareAnything } }),
  },
  demo: {
    setup:
      'Two stations use hybrid protection. You sit on the line between them and can change what they send. Later, imagine the bad day hybrid protection exists for: somebody breaks the lattice half.',
    runLabel: 'Swap in a zero',
    caveat: 'We hand you the lattice secret to play that bad day. Nobody has publicly broken ML-KEM. The toy handshake is also unsigned. SSH signs its handshake, so there the likelier culprit is a dishonest computer at the other end.',
    run(subject, seed, emit) {
      const rng = new SeededRng(`zero/${seed}`)
      const station = createToyHybrid(subject.hybrid)
      const text = 'Evacuate the harbour at dawn.'
      const zeroed = <T extends HybridOffer | HybridReply>(message: T): T => ({ ...message, point: null })

      const west = station.start(rng)
      const answer = attempt(() => station.answer(zeroed(west.offer), rng))
      const westKey = answer && attempt(() => station.finish(west.secrets, zeroed(answer.reply)))
      const connected = Boolean(answer && westKey && bytesEqual(answer.key, westKey))
      emit({
        title: 'Replace the curve numbers with zeros',
        detail: connected
          ? 'Both stations accept the zeros and agree on a key. Neither shows a warning.'
          : 'East looks at the result, sees a zero and hangs up. Nothing secret has been sent.',
        tremor: connected ? 'tremor' : 'calm',
      })

      // If the trick fails, the stations simply connect again without interference.
      let recorded = { offer: west.offer, secrets: west.secrets, ciphertext: answer?.reply.ciphertext, key: answer?.key }
      if (!connected) {
        const again = station.start(rng)
        const honest = station.answer(again.offer, rng)
        recorded = { ...again, ciphertext: honest.reply.ciphertext, key: honest.key }
      }
      const sealed = toySeal(recorded.key!, text)
      emit({
        title: connected ? 'Record what they say' : 'Let them connect normally, and record it',
        detail: `You have ${sealed.length} scrambled bytes. The lattice half still holds, so for now you can read nothing.`,
        tremor: 'calm',
      })

      // The bad day: the lattice secret is known. The curve's share is the only thing left.
      const latticeSecret = createToyKem().decaps(recorded.secrets.lattice, recorded.ciphertext!)
      const reading = toyOpen(mixSecrets(latticeSecret, encodePoint(null)), sealed)
      emit({
        title: 'Years later, the lattice half falls',
        detail: reading
          ? `The curve’s half was zero, so there is nothing left to break. The message says: “${reading}”`
          : 'You have the lattice half and still need the curve’s. It was not zero this time, so the message stays shut.',
        tremor: reading ? 'quake' : 'calm',
      })
      return {
        attackSucceeded: reading !== null,
        headline: reading ? 'The spare lock was never locked' : 'The second lock holds',
        detail: reading
          ? 'Both stations believed they had two locks. Only one was doing any work.'
          : 'This is exactly what hybrid protection is for: one half fell and the message did not.',
        facts: [
          { label: 'Zeros', value: connected ? 'Accepted' : 'Refused' },
          { label: 'Locks at work', value: connected ? '1 of 2' : '2 of 2' },
          { label: 'Message', value: reading ? 'Read' : 'Still sealed' },
        ],
      }
    },
  },
  tests: [
    {
      id: 'both-agree',
      name: 'Connect 30 times',
      description: 'Run 30 honest handshakes. Both sides must agree on the key.',
      detects: false,
      why: 'Honest stations never send zero, so the missing check is never needed. Agreement says nothing about how many locks are in use.',
      run(subject) {
        const hybrid = createToyHybrid(subject.hybrid)
        const rng = new SeededRng('zero-agree')
        for (let i = 0; i < 30; i++) {
          const { offer, secrets } = hybrid.start(rng)
          const { reply, key } = hybrid.answer(offer, rng)
          if (!bytesEqual(key, hybrid.finish(secrets, reply))) return fail(`Keys differ on run ${i + 1}.`)
        }
        return pass('30 out of 30 connections agree.')
      },
    },
    {
      id: 'bad-point',
      name: 'Send a number that is not on the curve',
      description: 'Offer 20 random points that do not belong to the curve. All must be refused.',
      detects: false,
      why: 'This is a sensible test, and it passes because a different check refuses them. Zero is a special case that belongs to the curve, so that check lets it in.',
      run(subject) {
        const hybrid = createToyHybrid(subject.hybrid)
        const rng = new SeededRng('zero-bad')
        const { offer } = hybrid.start(rng)
        for (let i = 0; i < 20; i++) {
          const point = { x: Math.floor(rng.float() * 1e6), y: Math.floor(rng.float() * 1e6) }
          if (!isOnCurve(point) && attempt(() => hybrid.answer({ ...offer, point }, rng))) return fail(`Bad point ${i + 1} was accepted.`)
        }
        return pass('20 out of 20 bad points are refused.')
      },
    },
    {
      id: 'send-zero',
      name: 'Send a zero',
      description: 'Send zeros in place of the curve number, in each direction. Both sides must refuse.',
      detects: true,
      why: 'Zero is the first odd value to try on anything that multiplies. Test both directions: Russh was missing the check on the client and on the server.',
      run(subject) {
        const hybrid = createToyHybrid(subject.hybrid)
        const rng = new SeededRng('zero-send')
        const { offer, secrets } = hybrid.start(rng)
        if (attempt(() => hybrid.answer({ ...offer, point: null }, rng))) return fail('The answering side accepted a zero.')
        const { reply } = hybrid.answer(offer, rng)
        if (attempt(() => hybrid.finish(secrets, { ...reply, point: null }))) return fail('The starting side accepted a zero.')
        return pass('Both sides refuse a zero.')
      },
    },
    {
      id: 'does-my-secret-matter',
      name: 'Ask whether my secret makes a difference',
      description: 'For an honest number and for zero, use 10 different secrets. Each must give a different result, or be refused.',
      detects: true,
      why: 'It tests the purpose of the lock instead of one known trick. If changing my secret changes nothing, that half of the key is worthless.',
      run({ hybrid }) {
        const honest = createToyHybrid().start(new SeededRng('zero-matter')).offer.point
        for (const [name, theirs] of [['an honest number', honest], ['zero', null]] as const) {
          const shares = Array.from({ length: 10 }, (_, i) => attempt(() => hybrid.curveShare(1000 + i, theirs))).filter((s) => s !== null)
          const different = new Set(shares.map((s) => s.join())).size
          if (different < shares.length) return fail(`Given ${name}, 10 different secrets gave ${different === 1 ? 'the same result' : `${different} results`}.`)
        }
        return pass('An honest number gives 10 different results. Zero is refused.')
      },
    },
  ],
  fix: {
    text: 'After the multiplication, stop if the result is zero. And when you fix a bug in one place, search for its copies. Russh 0.63.0 applies the same check to both the ordinary and the hybrid code.',
    sources: ['commit', 'advisory'],
  },
  takeaway: 'Two locks help only if both are really shut. When you fix a bug, look for its twin.',
  sources: [
    { id: 'advisory', title: 'Russh advisory GHSA-w3jg-pjxf-73p4', url: 'https://github.com/Eugeny/russh/security/advisories/GHSA-w3jg-pjxf-73p4' },
    { id: 'cve', title: 'CVE-2026-102824', url: 'https://www.cve.org/CVERecord?id=CVE-2026-102824' },
    { id: 'commit', title: 'Russh commit 8da8967, “sanitize Curve25519 params”', url: 'https://github.com/Eugeny/russh/commit/8da8967f196472576b1565d518a0ed60fce60f0c' },
    { id: 'rfc7748', title: 'RFC 7748, Elliptic Curves for Security (January 2016), section 6.1', url: 'https://www.rfc-editor.org/rfc/rfc7748#section-6.1' },
  ],
}
