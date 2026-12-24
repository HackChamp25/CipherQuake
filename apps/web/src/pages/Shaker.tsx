import { findBug, type Source } from '@cipherquake/bug-library'
import { OUTCOMES, SURVIVOR_NOTE } from '@cipherquake/shaker/report'
import { toyResults } from '@cipherquake/shaker/toy-results'
import { Link } from 'react-router'
import { Cites, SourceList } from '../components/Sources.tsx'

const sources: Source[] = [
  { id: 'crucible', title: 'Symbolic Software, “Crucible” (23 March 2026)', url: 'https://www.symbolic.software/blog/2026-03-23-crucible/' },
  { id: 'hardware', title: 'J. Park and others, “From FIPS to FPGA with LLM Agents”, arXiv:2611.25339 (November 2026)', url: 'https://arxiv.org/abs/2611.25339' },
]

type Suite = 'everyday' | 'thorough'
type Outcome = (typeof toyResults)[number]['everyday']

const count = (suite: Suite, outcome: Outcome) => toyResults.filter((r) => r[suite] === outcome).length
const score = (suite: Suite) => ({ killed: count(suite, 'killed'), decided: count(suite, 'killed') + count(suite, 'survived') })

const COMMANDS = `corepack pnpm install
corepack pnpm shake packages/shaker/targets/toy/everyday.config.ts --html board.html`

const CONFIG = `export default {
  name: 'My library',
  target: '../my-library',
  build: { name: 'Type check', command: ['{node}', 'node_modules/typescript/bin/tsc', '--noEmit'] },
  tests: [{ name: 'Unit tests', command: ['{node}', 'test/index.js'] }],
  mutations: [{
    id: 'accept-tampered',
    title: 'Accept tampered ciphertexts',
    description: 'Skip the comparison after re-encryption.',
    file: 'src/kem.ts',
    find: 'if (!equal(c, c2))',
    replace: 'if (c.length !== c2.length)',
    exhibit: 'tamper-check',
  }],
}`

function OutcomeText({ outcome }: { outcome: Outcome }) {
  const o = OUTCOMES.find((x) => x.outcome === outcome)!
  return <span className={`fate fate-${outcome}`}><span aria-hidden="true">{o.mark}</span> {o.label}</span>
}

export function ShakerPage() {
  const [everyday, thorough] = [score('everyday'), score('thorough')]
  return (
    <div className="page shaker">
      <header className="page-head">
        <h1>Shake the tests</h1>
        <p className="lead">
          Your tests pass. Would they notice if the code were wrong? Shaker is a command-line tool that plants one bug at a time in a copy of your code, runs your tests, and lists the bugs they miss.
        </p>
      </header>

      <section aria-labelledby="board-title">
        <h2 id="board-title">Same bugs, two test suites</h2>
        <p className="lead">
          The target is our toy engine. The everyday suite checks that things work and that wrong keys and messages fail. It caught {everyday.killed} of {everyday.decided} bugs.
          Adding five tests from the Museum caught {thorough.killed} of {thorough.decided}.
        </p>
        <div className="board" role="region" aria-label="Kill board" tabIndex={0}>
          <table>
            <thead><tr><th scope="col">Planted bug</th><th scope="col">Everyday tests</th><th scope="col">Thorough tests</th></tr></thead>
            <tbody>
              {toyResults.map((r) => {
                const exhibit = r.exhibit ? findBug(r.exhibit) : undefined
                return (
                  <tr key={r.id}>
                    <th scope="row">
                      <span className="board-bug">{r.title}</span>
                      <span className="board-change">{r.description}</span>
                      {exhibit && <Link to={`/museum/${exhibit.id}`}>{exhibit.title === r.title ? 'See the exhibit' : `Related exhibit: ${exhibit.title}`}</Link>}
                    </th>
                    <td><OutcomeText outcome={r.everyday} /></td>
                    <td><OutcomeText outcome={r.thorough} /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="note">Recorded from real runs, not run in your browser. An automated test repeats both runs and fails if this table is out of date.</p>
      </section>

      <section aria-labelledby="read-title">
        <h2 id="read-title">How to read a result</h2>
        <dl className="fates">
          {OUTCOMES.map((o) => (
            <div key={o.outcome}><dt><OutcomeText outcome={o.outcome} /></dt><dd>{o.meaning}</dd></div>
          ))}
        </dl>
        <p className="caveat">{SURVIVOR_NOTE} And a perfect score only covers the bugs you thought to plant.</p>
      </section>

      <section aria-labelledby="run-title">
        <h2 id="run-title">Run it yourself</h2>
        <p className="lead">You need this repository and Node 22.18 or later. Shaker is not published as a package.</p>
        <figure className="terminal"><figcaption>Shake the toy engine and write a kill board</figcaption><pre tabIndex={0} aria-label="Commands"><code>{COMMANDS}</code></pre></figure>
        <figure className="terminal"><figcaption>A config for your own code</figcaption><pre tabIndex={0} aria-label="Example config"><code>{CONFIG}</code></pre></figure>
        <div className="prose">
          <p>Shaker works in a temporary copy and checks afterwards that your original files are unchanged. It runs the commands in the config, so only use code and configs you trust.</p>
          <p>The repository also has a config for a real library, the ML-KEM code in @noble/post-quantum. You download the library yourself.</p>
        </div>
      </section>

      <section aria-labelledby="prior-title">
        <h2 id="prior-title">Not the first to shake</h2>
        <div className="prose">
          <p>Planting bugs to test the tests is called mutation testing, and it is an old idea. Shaker applies it to a short list of mistakes that cryptographic code has really made.</p>
          <p>Crucible, by Symbolic Software, comes at the problem from the other side. It is a ready-made set of tests, built from bug classes found in audits, that you run against ML-KEM and ML-DSA code. If Shaker shows you a gap, Crucible may have the test that fills it. <Cites ids={['crucible']} sources={sources} /></p>
          <p>A November 2026 paper measured the same thing in post-quantum hardware. Tests that all passed caught 76% of 399 planted faults. The paper counts a timeout as caught. Shaker does not. <Cites ids={['hardware']} sources={sources} /></p>
        </div>
      </section>

      <section aria-labelledby="shaker-sources">
        <h3 id="shaker-sources">Sources</h3>
        <SourceList sources={sources} />
      </section>
    </div>
  )
}
