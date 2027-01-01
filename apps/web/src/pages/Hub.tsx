import type { Source } from '@cipherquake/bug-library'
import { Link } from 'react-router'
import { Cites, SourceList } from '../components/Sources.tsx'

const stations: { name: string; verb: string; text: string; to: string }[] = [
  { name: 'Epicentre', verb: 'Run', text: 'Run the quantum algorithm behind the threat, on simulated qubits, and break a tiny lock with it.', to: '/epicentre' },
  { name: 'Museum', verb: 'Learn', text: 'Nine kinds of real implementation bug. Read the story, trigger the bug, then find the test that catches it.', to: '/museum' },
  { name: 'Arena', verb: 'Attack', text: 'Thirty-five locks to break with your own code, from a first cipher to power traces. Solve one and bring back the flag.', to: '/arena' },
  { name: 'Simulator', verb: 'See', text: 'Record an encrypted chat, jump to a Q-Day you choose, and watch it get cracked. Then try again with hybrid protection.', to: '/simulator' },
  { name: 'Shaker', verb: 'Test', text: 'A command-line tool that plants bugs in crypto code and reports which ones your tests miss.', to: '/shaker' },
  { name: 'Bunker', verb: 'Protect', text: 'An experimental file vault. It wraps one key with three different kinds of maths, and can drop one if it breaks.', to: '/bunker' },
]

const sources: Source[] = [
  { id: 'ir8547', title: 'NIST IR 8547, Transition to Post-Quantum Cryptography Standards (October 2026)', url: 'https://csrc.nist.gov/pubs/ir/8547/final' },
  { id: 'fips203', title: 'NIST FIPS 203, ML-KEM (August 2024)', url: 'https://csrc.nist.gov/pubs/fips/203/final' },
  { id: 'fips204', title: 'NIST FIPS 204, ML-DSA (August 2024)', url: 'https://csrc.nist.gov/pubs/fips/204/final' },
  { id: 'bugs', title: 'D. J. Bernstein, “Bugs happen” (July 2026)', url: 'https://blog.cr.yp.to/20260704-bugs.html' },
]

export function HubPage() {
  return (
    <>
      <section className="stations" aria-labelledby="stations-title">
        <h2 id="stations-title">Six stations on one fault line</h2>
        <div className="fault">
          <svg className="fault-line" viewBox="0 0 1200 120" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 70 90 62 130 84 250 48 300 66 420 40 470 78 590 58 640 74 760 36 820 60 930 44 980 82 1090 56 1200 66" />
          </svg>
          <ol className="station-list">
            {stations.map((s) => (
              <li key={s.name} className="station">
                <svg className="station-mark" viewBox="0 0 40 36" aria-hidden="true"><path d="M20 3 37 33H3Z" /></svg>
                <h3>{s.name}</h3>
                <p className="station-verb">{s.verb}</p>
                <p>{s.text}</p>
                <Link className="button button-lamp" to={s.to}>Open the {s.name}</Link>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="why" aria-labelledby="why-title">
        <h2 id="why-title">Why the ground is moving</h2>
        <div className="why-body">
          <p>
            Much of today’s public-key cryptography rests on two maths problems that a large enough quantum computer could solve.
            Nobody knows when such a machine will exist. The awkward part is that someone can record your encrypted traffic today and decrypt it then.
            NIST calls this “harvest now, decrypt later”. <Cites ids={['ir8547']} sources={sources} />
          </p>
          <p>
            Replacements exist. NIST published ML-KEM and ML-DSA in August 2024, and plans to deprecate the vulnerable algorithms after 2030
            and disallow them after 2035. <Cites ids={['fips203', 'fips204', 'ir8547']} sources={sources} />
          </p>
          <p>
            New maths means new code, and new code has bugs. Several have already shipped in post-quantum libraries, including the official reference versions.
            In those cases nobody had to break the maths. The code did it for them. <Cites ids={['bugs']} sources={sources} />
          </p>
          <p>You can feel both here. The Simulator records now and decrypts later; the Museum is all broken code. <Link to="/museum">Start with the Museum</Link>.</p>
        </div>
        <div className="why-sources">
          <h3>Sources</h3>
          <SourceList sources={sources} />
        </div>
      </section>
    </>
  )
}
