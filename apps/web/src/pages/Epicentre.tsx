import type { Source } from '@cipherquake/bug-library'
import { memoryNeeded, TOY_RSA_KEYS, toyRsaDecrypt, toyRsaEncrypt } from '@cipherquake/quantum-lab'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Choice } from '../components/Choice.tsx'
import { Dial } from '../components/Dial.tsx'
import { Cites, SourceList } from '../components/Sources.tsx'
import { Spikes } from '../components/Spikes.tsx'
import { prefersReducedMotion, report } from '../seismo/station.ts'
import { factor } from '../worker/client.ts'
import type { LabAttempt, LabRun } from '../worker/protocol.ts'

const sources: Source[] = [
  { id: 'shor', title: 'P. W. Shor, “Polynomial-Time Algorithms for Prime Factorization and Discrete Logarithms on a Quantum Computer”', url: 'https://arxiv.org/abs/quant-ph/9508027' },
  { id: 'fifteen', title: 'E. Lucero and others, “Computing prime factors with a Josephson phase qubit quantum processor” (2012)', url: 'https://arxiv.org/abs/1202.5707' },
  { id: 'ge19', title: 'C. Gidney and M. Ekerå, “How to factor 2048 bit RSA integers in 8 hours using 20 million noisy qubits” (2019)', url: 'https://arxiv.org/abs/1905.09749' },
  { id: 'g25', title: 'C. Gidney, “How to factor 2048 bit RSA integers with less than a million noisy qubits” (May 2025)', url: 'https://arxiv.org/abs/2505.15917' },
  { id: 'pinnacle', title: 'P. Webster and others, “The Pinnacle Architecture” (February 2026)', url: 'https://arxiv.org/abs/2602.11457' },
  { id: 'google', title: 'R. Babbush and others, “Securing Elliptic Curve Cryptocurrencies against Quantum Vulnerabilities” (March 2026)', url: 'https://arxiv.org/abs/2603.28846' },
  { id: 'atoms', title: 'M. Cain and others, “Shor’s algorithm is possible with as few as 10,000 reconfigurable atomic qubits” (March 2026)', url: 'https://arxiv.org/abs/2603.28627' },
  { id: 'modular', title: 'T. Xue and J. P. Covey, “Factoring 2048 bit RSA integers with a half-million-qubit modular atomic processor” (May 2026)', url: 'https://arxiv.org/abs/2605.03951' },
  { id: 'cat', title: 'A. Pappalardo and others, “Shor’s algorithm compiled on cat qubits” (October 2026)', url: 'https://arxiv.org/abs/2610.37839' },
  { id: 'willow', title: 'Google Quantum AI, “Quantum error correction below the surface code threshold” (August 2024)', url: 'https://arxiv.org/abs/2408.13687' },
  { id: 'tweezer', title: 'H. J. Manetsch and others, “A tweezer array with 6100 highly coherent atomic qubits” (March 2024)', url: 'https://arxiv.org/abs/2403.12021' },
  { id: 'radar', title: 'Cloudflare, 2026 Radar Year in Review (December 2026)', url: 'https://blog.cloudflare.com/radar-2026-year-in-review/' },
]

type Kind = 'built' | 'rsa' | 'curve'
const KINDS: Record<Kind, string> = { built: 'Built in a lab', rsa: 'Estimate to break RSA-2048', curve: 'Estimate to break a 256-bit curve' }
const QUBITS: { source: string; date: string; kind: Kind; qubits: number; text: string; detail: string }[] = [
  { source: 'tweezer', date: 'March 2024', kind: 'built', qubits: 6100, text: '6,100', detail: 'Atoms held in place as qubits. They were not running an algorithm like this one' },
  { source: 'willow', date: 'August 2024', kind: 'built', qubits: 101, text: '101', detail: 'Working together as one better, error-corrected qubit' },
  { source: 'ge19', date: 'May 2019', kind: 'rsa', qubits: 20e6, text: '20 million', detail: '8 hours' },
  { source: 'g25', date: 'May 2025', kind: 'rsa', qubits: 1e6, text: 'Under 1 million', detail: 'Under a week' },
  { source: 'pinnacle', date: 'February 2026', kind: 'rsa', qubits: 1e5, text: 'Under 100,000', detail: 'A newer kind of error correction' },
  { source: 'modular', date: 'May 2026', kind: 'rsa', qubits: 5e5, text: '500,000', detail: 'Atoms, spread over linked modules' },
  { source: 'cat', date: 'October 2026', kind: 'rsa', qubits: 23000, text: 'About 23,000', detail: 'About 3 days, on “cat” qubits that almost never flip' },
  { source: 'google', date: 'March 2026', kind: 'curve', qubits: 5e5, text: 'Under 500,000', detail: 'Minutes' },
  { source: 'atoms', date: 'March 2026', kind: 'curve', qubits: 26000, text: '26,000', detail: 'A few days, on atoms' },
]
const [LOW, HIGH] = [1.5, 8]
const place = (qubits: number) => `${((Math.log10(qubits) - LOW) / (HIGH - LOW)) * 100}%`

const WHY: Record<LabAttempt['outcome'], string> = {
  factored: 'it worked',
  'no-period': 'the reading did not reveal a rhythm',
  'odd-period': 'the rhythm was an odd number, which is no use here',
  'dead-end': 'the rhythm was right but led nowhere',
}

function memoryText(qubits: number): string {
  const units = ['bytes', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB', 'EiB', 'ZiB']
  let size = memoryNeeded(qubits)
  let unit = 0
  while (size >= 1024 && unit < units.length - 1) { size /= 1024; unit++ }
  return `${size.toLocaleString('en-GB')} ${units[unit]}`
}
const compared = (qubits: number) =>
  qubits <= 21 ? 'This page can do it. 21 is what our largest lock uses.'
    : qubits <= 30 ? 'A good laptop can hold this.'
      : qubits <= 36 ? 'You would need a very large server.'
        : qubits <= 45 ? 'Supercomputer territory.'
          : 'More than you can reasonably buy. This is why real quantum computers are interesting.'

const STEP_MS = 1300
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function Lab() {
  const [n, setN] = useState(35)
  const [secret, setSecret] = useState(12)
  const [run, setRun] = useState<LabRun | null>(null)
  const [stage, setStage] = useState(0)
  const [busy, setBusy] = useState(false)
  const [tries, setTries] = useState(0)
  const [problem, setProblem] = useState(false)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])

  const key = TOY_RSA_KEYS.find((k) => k.n === n)!
  const locked = toyRsaEncrypt(key, secret)
  const clear = () => { setRun(null); setStage(0); setProblem(false) }

  const start = async () => {
    clear()
    setBusy(true)
    setTries(0)
    try {
      const result = await factor(n, (count) => { if (alive.current) setTries(count) })
      for (let s = 1; s <= 4; s++) {
        if (!alive.current) return
        setRun(result)
        setStage(s)
        if (s === 1) report('calm', `${result.inputQubits + result.workQubits} simulated qubits ready`, 'Qubits ready')
        if (s === 2) report('tremor', 'An echo in the numbers', 'Echo')
        if (s === 4) report('quake', `TOY-RSA ${n} broken by Shor’s algorithm`, `${n} = ${result.factors.join(' × ')}`)
        if (s < 4 && !prefersReducedMotion()) await wait(STEP_MS)
      }
    } catch {
      if (alive.current) setProblem(true)
    } finally {
      if (alive.current) setBusy(false)
    }
  }

  const last = run?.attempts.at(-1)
  const failed = run?.attempts.slice(0, -1) ?? []
  const size = run ? 2 ** run.inputQubits : 0

  return (
    <section aria-labelledby="lab-title">
      <h2 id="lab-title">Break a tiny lock</h2>
      <p className="lead">RSA locks a message with a public number made from two secret primes. Find the primes and you can unlock it. Pick a lock, hide a number in it, and let the qubits loose.</p>
      <Choice legend="The public number" value={String(n)} disabled={busy} options={TOY_RSA_KEYS.map((k) => ({ value: String(k.n), label: String(k.n) }))}
        onChange={(v) => { setN(Number(v)); setSecret(Math.min(secret, Number(v) - 2)); clear() }} />
      <Dial label="Your secret number" value={secret} min={2} max={n - 2} text={String(secret)} disabled={busy} onChange={(v) => { setSecret(v); clear() }} />
      <p>An eavesdropper sees the public number <strong>{n}</strong>, the public exponent <strong>{key.e}</strong> and the locked number <strong data-testid="locked">{locked}</strong>.{locked === secret && ' (Tiny locks sometimes leave a number unchanged. Real RSA pads messages to avoid problems like this.)'}</p>
      <div className="controls">
        <button type="button" className="button button-lamp" onClick={() => void start()} disabled={busy}>
          {!busy ? 'Run Shor’s algorithm' : run ? 'Reading the qubits' : tries > 0 ? `Running, attempt ${tries + 1}` : 'Running'}
        </button>
      </div>
      {problem && <p className="problem" role="alert">The lab stopped unexpectedly. Run it again.</p>}

      {run && last && (
        <div className="printout" data-testid="lab-result">
          <p className="printout-title">Shor’s algorithm on {n}, using {run.inputQubits + run.workQubits} simulated qubits</p>
          {failed.length > 0 && (
            <details className="failed">
              <summary>{failed.length === 1 ? 'The first attempt failed' : `The first ${failed.length} attempts failed`}, which is normal</summary>
              <ol>{failed.map((a, i) => <li key={i}>Attempt {i + 1}, with multiplier {a.base}: {WHY[a.outcome]}.</li>)}</ol>
            </details>
          )}
          <ol className="steps printout-body" aria-live="polite">
            <li className="step"><h3>Try every input at once</h3>
              <p>{run.inputQubits} qubits are put into an even mix of all {size.toLocaleString('en-GB')} inputs. For each input x, the machine works out {last.base} to the power x, and keeps the remainder after dividing by {n}.</p></li>
            {stage >= 2 && (
              <li className="step"><h3>Listen for the echo</h3>
                <p>Those remainders repeat in a rhythm. We read the answer qubits and got {last.heard}. Only inputs that give {last.heard} are left, evenly spaced like aftershocks. The spacing would tell us the secret, but a real machine lets you read only one spike, at random.</p>
                <Spikes title="Odds of each input" values={run.echo} from="Input 0" to="Input 63" description={`The spikes are ${last.period} apart.`} /></li>
            )}
            {stage >= 3 && (
              <li className="step"><h3>Turn the rhythm into peaks</h3>
                <p>The quantum Fourier transform makes the wrong answers cancel out and the useful ones pile up. One reading now carries a clue about the spacing. We read {last.reading.toLocaleString('en-GB')}.</p>
                <Spikes title="Odds of each reading" values={run.spectrum} from="0" to={(size - 1).toLocaleString('en-GB')}
                  reading={{ at: (last.reading + 0.5) / size, label: `We read ${last.reading.toLocaleString('en-GB')}` }}
                  description={`${last.period} evenly spaced peaks, one for each step of the rhythm. The first is at 0.`} /></li>
            )}
            {stage >= 4 && (
              <li className="step"><h3>Finish on an ordinary computer</h3>
                <p>School arithmetic turns {last.reading.toLocaleString('en-GB')} out of {size.toLocaleString('en-GB')} into the rhythm, {last.period}, and the rhythm into the two primes.</p></li>
            )}
          </ol>
          {stage >= 4 && (
            <div className="verdict verdict-quake" data-testid="lab-verdict">
              <h3>{n} = {run.factors[0]} × {run.factors[1]}</h3>
              <p>With the primes, the eavesdropper unlocks {locked} and reads your secret: <strong>{toyRsaDecrypt(key, run.factors, locked)}</strong>.</p>
              <p>You could have done this one in your head. The point is how the work grows: for numbers hundreds of digits long, no known ordinary method is fast enough, and Shor’s method would be. <Cites ids={['shor']} sources={sources} /></p>
            </div>
          )}
        </div>
      )}
      <p className="caveat">
        What is real here: every amplitude is calculated, and each reading is random, so each run differs. What is simplified: the qubits never make mistakes, the multiplication is done in one step instead of many small gates, and a real machine would never show you these charts.
      </p>
    </section>
  )
}

function Mark({ kind }: { kind: Kind }) {
  return <svg className={`mark mark-${kind}`} viewBox="0 0 16 16" aria-hidden="true">
    {kind === 'built' ? <path d="M3 3h10v10H3z" /> : kind === 'rsa' ? <circle cx="8" cy="8" r="6" /> : <path d="M8 1l7 7-7 7-7-7z" />}
  </svg>
}

function Distance() {
  return (
    <section aria-labelledby="distance-title">
      <h2 id="distance-title">How far away is the big one?</h2>
      <p className="lead">Nobody knows the date. But researchers do publish how many qubits an attack would need, and since 2019 the best estimates have dropped from millions to tens of thousands.</p>
      <div className="distance">
        <table>
          <caption>Physical qubits. The first line marks 100, and each line after it is ten times more</caption>
          <thead><tr><th scope="col">When</th><th scope="col">Qubits</th><th scope="col" className="track-head" aria-label="Position on the scale">
            <span className="track">{[2, 3, 4, 5, 6, 7].map((p) => <span key={p} style={{ left: place(10 ** p) }}>{['100', '1,000', '10,000', '100,000', '1m', '10m'][p - 2]}</span>)}</span>
          </th></tr></thead>
          {(['built', 'rsa', 'curve'] as const).map((kind) => (
            <tbody key={kind}>
              <tr className="distance-group"><th colSpan={3} scope="rowgroup"><Mark kind={kind} /> {KINDS[kind]}</th></tr>
              {QUBITS.filter((q) => q.kind === kind).map((q) => (
                <tr key={q.source}>
                  <th scope="row">{q.date} <Cites ids={[q.source]} sources={sources} /></th>
                  <td><strong>{q.text}</strong><span className="distance-detail">{q.detail}</span></td>
                  <td className="track-cell"><span className="track">{[2, 3, 4, 5, 6, 7].map((p) => <i key={p} style={{ left: place(10 ** p) }} />)}<span className="track-mark" style={{ left: place(q.qubits) }}><Mark kind={kind} /></span></span></td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      <p className="caveat">Don’t read the gap as a countdown. These are plans on paper, each assuming different hardware that nobody has built at that size. Raw counts also hide the hard part, which is keeping qubits accurate for hours or days.</p>
      <div className="prose">
        <p>For scale, in 2012 a real quantum chip ran a cut-down version of this algorithm to factor 15. It got the right answer 48% of the time. <Cites ids={['fifteen']} sources={sources} /></p>
      </div>
    </section>
  )
}

export function EpicentrePage() {
  const [qubits, setQubits] = useState(30)
  return (
    <div className="page epicentre">
      <header className="page-head">
        <h1>Where the shock starts</h1>
        <p className="lead">One quantum algorithm causes most of the trouble. Peter Shor published it in the 1990s. Here your browser simulates the qubits and runs it, on locks small enough to break.</p>
      </header>

      <Lab />

      <section aria-labelledby="wall-title">
        <h2 id="wall-title">Why not simulate a big one?</h2>
        <p className="lead">Because every extra qubit doubles the memory. Ordinary computers hit a wall quickly.</p>
        <Dial label="Qubits to simulate" value={qubits} min={1} max={60} text={String(qubits)} onChange={setQubits} />
        <p className="memory" aria-live="polite"><strong>{memoryText(qubits)}</strong> <span>{compared(qubits)}</span></p>
      </section>

      <Distance />

      <section aria-labelledby="defence-title">
        <h2 id="defence-title">Meanwhile, the defence is moving</h2>
        <p className="reading-big"><strong>73%</strong> of human HTTPS connections to Cloudflare used post-quantum encryption by late 2026, up from about 60% at the start of the year. <Cites ids={['radar']} sources={sources} /></p>
        <div className="prose">
          <p>That covers traffic to one large network, not the whole internet, and it protects messages against being recorded now and read later. It doesn’t mean everything around them has been upgraded.</p>
          <p>See what that protection buys you in the <Link to="/simulator">Simulator</Link>, then how the new code can still go wrong in the <Link to="/museum">Museum</Link>.</p>
        </div>
      </section>

      <section aria-labelledby="epicentre-sources">
        <h3 id="epicentre-sources">Sources</h3>
        <SourceList sources={sources} />
        <p className="note">Figures were checked against each paper’s abstract, and Cloudflare’s report, on 24 December 2026. This is a selection, not every estimate ever published.</p>
      </section>
    </div>
  )
}
