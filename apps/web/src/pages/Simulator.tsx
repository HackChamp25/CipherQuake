import type { Source } from '@cipherquake/bug-library'
import { toHex, type Point } from '@cipherquake/toy-engine'
import { useEffect, useRef, useState, type SyntheticEvent } from 'react'
import { Link } from 'react-router'
import { Choice } from '../components/Choice.tsx'
import { Dial } from '../components/Dial.tsx'
import { ExposurePlanner } from '../components/ExposurePlanner.tsx'
import { Cites, SourceList } from '../components/Sources.tsx'
import { prefersReducedMotion, report } from '../seismo/station.ts'
import type { Attack, Line, Protection, Speaker, Tape } from '../simulator/chat.ts'
import { attack as runAttack, record } from '../worker/client.ts'

const sources: Source[] = [
  { id: 'ir8547', title: 'NIST IR 8547, Transition to Post-Quantum Cryptography Standards (October 2026)', url: 'https://csrc.nist.gov/pubs/ir/8547/final' },
  { id: 'shor', title: 'P. W. Shor, “Polynomial-Time Algorithms for Prime Factorization and Discrete Logarithms on a Quantum Computer”', url: 'https://arxiv.org/abs/quant-ph/9508027' },
  { id: 'sp227', title: 'NIST SP 800-227, section 4.6 (September 2025)', url: 'https://csrc.nist.gov/pubs/sp/800/227/final' },
  { id: 'rfc10024', title: 'RFC 10024, PQ/T Hybrid Key Agreement Mechanisms for TLS 1.3 (August 2026)', url: 'https://datatracker.ietf.org/doc/rfc10024/' },
  { id: 'fips203', title: 'NIST FIPS 203, ML-KEM (August 2024)', url: 'https://csrc.nist.gov/pubs/fips/203/final' },
]

const OPENING: Line[] = [
  { from: 'Alice', text: 'Did the readings from sector 9 come through?' },
  { from: 'Bob', text: 'Yes. Keep them quiet, the dam is weaker than we told the press.' },
  { from: 'Alice', text: 'How long do we have to keep it secret?' },
  { from: 'Bob', text: 'Decades, probably.' },
]
const MAX_LINES = 10
const MAX_LENGTH = 120
const STEP_MS = 900
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const NAMES: Record<Protection, string> = { curve: 'Curve only', hybrid: 'Hybrid' }

const pointText = (P: NonNullable<Point>) => `(${P.x.toLocaleString('en-GB')}, ${P.y.toLocaleString('en-GB')})`
const shorten = (hex: string, length: number) => (hex.length > length ? `${hex.slice(0, length)}…` : hex)

interface Run { stage: number; result: Attack; year: number }

export function SimulatorPage() {
  const [now] = useState(() => new Date().getFullYear())
  const [qDay, setQDay] = useState(now + 15)
  const [lines, setLines] = useState(OPENING)
  const [protection, setProtection] = useState<Protection>('curve')
  const [tape, setTape] = useState<Tape | null>(null)
  const [runs, setRuns] = useState<Partial<Record<Protection, Run>>>({})
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState(false)
  const alive = useRef(true)
  const recording = useRef<HTMLElement>(null)

  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])

  // The conversation is encrypted afresh whenever the text or the protection changes.
  useEffect(() => {
    let current = true
    record(protection, lines, 'visit')
      .then((t) => { if (current) { setTape(t); setProblem(false) } })
      .catch(() => { if (current) setProblem(true) })
    return () => { current = false }
  }, [lines, protection])

  const edit = (next: Line[]) => {
    setLines(next)
    setRuns({})
  }

  const jump = async () => {
    if (!tape) return
    const mode = tape.protection
    setBusy(true)
    try {
      const result = await runAttack(tape)
      const read = result.readings.some((r) => r !== null)
      for (let stage = 1; stage <= 4; stage++) {
        if (!alive.current) return
        setRuns((r) => ({ ...r, [mode]: { stage, result, year: qDay } }))
        if (stage === 1) report('calm', `The year is ${qDay}, by your assumption`, String(qDay))
        if (stage === 2) report('tremor', 'The toy curve is broken', 'Curve broken')
        if (stage === 4) {
          if (read) report('quake', 'Every recorded message is readable', 'Messages read')
          else report('calm', 'Hybrid held: every message is still sealed', 'Still sealed')
        }
        if (stage < 4 && !prefersReducedMotion()) await wait(STEP_MS)
      }
    } catch {
      if (alive.current) setProblem(true)
    } finally {
      if (alive.current) setBusy(false)
    }
  }

  const replay = () => {
    setProtection('hybrid')
    recording.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
    recording.current?.focus({ preventScroll: true })
  }

  const ready = tape?.protection === protection && tape.messages.length === lines.length
  const run = runs[protection]

  return (
    <div className="page simulator">
      <header className="page-head">
        <h1>Record now, read later</h1>
        <p className="lead">
          Alice and Bob chat in private. Eve cannot read a word, so she simply keeps the recording and waits for a better computer.
        </p>
      </header>

      <section ref={recording} tabIndex={-1} aria-labelledby="record-title">
        <h2 id="record-title">Record the chat</h2>
        <Choice
          legend="How the chat key is protected"
          value={protection}
          onChange={setProtection}
          disabled={busy}
          options={[{ value: 'curve', label: 'Curve only' }, { value: 'hybrid', label: 'Hybrid: curve and lattice' }]}
        />
        <div className="wire">
          <div className="chat">
            <h3>What Alice and Bob see</h3>
            <ol>
              {lines.map((l, i) => (
                <li key={i} className={l.from === 'Alice' ? 'say say-alice' : 'say say-bob'}><strong>{l.from}</strong> <span>{l.text}</span></li>
              ))}
            </ol>
            <Composer lines={lines} onChange={edit} disabled={busy} />
          </div>
          <EveTape tape={ready ? tape : null} />
        </div>
        {problem && <p className="problem" role="alert">The simulation stopped unexpectedly. Reload the page to start again.</p>}
      </section>

      <section aria-labelledby="qday-title">
        <h2 id="qday-title">Pick your Q-Day</h2>
        <p className="lead">
          Q-Day is when someone has a quantum computer big enough to break today’s public-key cryptography. Nobody knows the date, or whether there will be one.
          So you choose. The slider starts at 15 years for no better reason than that it is the middle.
        </p>
        <Dial label="Q-Day, by my assumption" value={qDay} min={now + 1} max={now + 30} text={String(qDay)} disabled={busy}
          onChange={(year) => { setQDay(year); setRuns({}) }} />
        <div className="controls">
          <button type="button" className="button button-lamp" onClick={() => void jump()} disabled={busy || !ready}>
            {busy ? 'Working' : `Jump to ${qDay}`}
          </button>
        </div>
        <p className="caveat">
          Stand-in, not a quantum computer. A real attack would use Shor’s algorithm. <Cites ids={['shor']} sources={sources} />{' '}
          Here an ordinary classical search breaks a curve small enough to break that way. The key it finds is real; the method would be hopeless against a real curve.
          To watch Shor’s algorithm itself run on simulated qubits, <Link to="/epicentre">visit the Epicentre</Link>.
        </p>

        {run && <Results run={run} protection={protection} lines={lines} />}

        <div aria-live="polite">
          {run?.stage === 4 && protection === 'curve' && (
            <div className="controls">
              <button type="button" className="button button-lamp" onClick={replay} disabled={busy}>Replay the chat with hybrid</button>
            </div>
          )}
        </div>

        {runs.curve?.stage === 4 && runs.hybrid?.stage === 4 && (
          <table className="compare">
            <caption>Same chat, same curve keys, same attack in {qDay}</caption>
            <thead><tr><th scope="col">Protection</th><th scope="col">Curve broken?</th><th scope="col">Messages read</th></tr></thead>
            <tbody>
              {(['curve', 'hybrid'] as const).map((p) => (
                <tr key={p}>
                  <th scope="row">{NAMES[p]}</th>
                  <td>Yes</td>
                  <td>{runs[p]!.result.readings.filter((r) => r !== null).length} of {lines.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section aria-labelledby="hybrid-title">
        <h2 id="hybrid-title">Why hybrid holds</h2>
        <div className="prose">
          <p>
            Hybrid mode makes two shared secrets, one from the curve and one from a lattice scheme, and hashes both into the chat key.
            NIST says a well-designed combination stays secure if at least one part does. Eve breaks the curve, and still has only half of the recipe. <Cites ids={['sp227']} sources={sources} />
          </p>
          <p>
            It protects in both directions. If a bug turns up in the newer lattice code, as it does in the Museum, the curve is still there.
            Real connections can already work this way: an IETF specification for TLS 1.3 pairs elliptic curves with ML-KEM. <Cites ids={['rfc10024']} sources={sources} />
          </p>
          <p>
            One honest limit. Our Eve attacks only the curve. Our lattice scheme is a toy too, and a determined visitor could brute-force its 32-bit messages.
            Real ML-KEM uses 256-bit messages and much larger lattices. <Cites ids={['fips203']} sources={sources} />
          </p>
        </div>
      </section>

      <section aria-labelledby="mosca-title">
        <h2 id="mosca-title">Would your data survive?</h2>
        <p className="lead">
          Mosca’s inequality: if the years your data must stay secret, plus the years your migration takes, exceed the years until Q-Day, some of your data will be exposed. <Cites ids={['ir8547']} sources={sources} />
        </p>
        <p className="note">This uses the Q-Day you picked above, {qDay}, and assumes you start migrating this year. It is arithmetic on your assumptions, not a forecast.</p>
        <ExposurePlanner now={now} qDay={qDay} />
      </section>

      <section aria-labelledby="sim-sources">
        <h3 id="sim-sources">Sources</h3>
        <SourceList sources={sources} />
      </section>
    </div>
  )
}

function Composer({ lines, onChange, disabled }: { lines: Line[]; onChange: (lines: Line[]) => void; disabled: boolean }) {
  const [text, setText] = useState('')
  const last = lines.at(-1)?.from
  const [from, setFrom] = useState<Speaker>('Alice')
  const full = lines.length >= MAX_LINES

  const send = (event: SyntheticEvent) => {
    event.preventDefault()
    const trimmed = text.trim()
    if (!trimmed || full) return
    onChange([...lines, { from, text: trimmed }])
    setText('')
    setFrom(from === 'Alice' ? 'Bob' : 'Alice')
  }

  return (
    <form className="composer" onSubmit={send}>
      <Choice legend="Speak as" value={from} onChange={setFrom} disabled={disabled || full}
        options={[{ value: 'Alice', label: 'Alice' }, { value: 'Bob', label: 'Bob' }]} />
      <div className="composer-row">
        <label htmlFor="message">Your message</label>
        <input id="message" type="text" value={text} maxLength={MAX_LENGTH} autoComplete="off" disabled={disabled || full}
          onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="button button-outline" disabled={disabled || full || !text.trim()}>Send</button>
      </div>
      <p className="note">
        {full ? 'Eve’s tape is full. ' : 'What you type stays in this tab. '}
        {lines !== OPENING && last && (
          <button type="button" className="quiet-button" onClick={() => onChange(OPENING)} disabled={disabled}>Start the chat again</button>
        )}
      </p>
    </form>
  )
}

function EveTape({ tape }: { tape: Tape | null }) {
  return (
    <div className="printout tape" data-testid="tape">
      <h3 className="printout-title">What Eve records</h3>
      {tape ? (
        <dl>
          <div><dt>Alice’s public point</dt><dd>{pointText(tape.alicePoint)}</dd></div>
          <div><dt>Bob’s public point</dt><dd>{pointText(tape.bobPoint)}</dd></div>
          {tape.lattice && (
            <>
              <div><dt>Bob’s lattice key</dt><dd>{tape.lattice.bobKey.t.flat().slice(0, 8).join(' ')}…</dd></div>
              <div><dt>Alice’s lattice reply</dt><dd>{tape.lattice.ciphertext.v.slice(0, 8).join(' ')}…</dd></div>
            </>
          )}
          {tape.messages.map((m, i) => (
            <div key={i}><dt>Message {i + 1}, from {m.from}</dt><dd>{shorten(toHex(m.sealed), 44)}</dd></div>
          ))}
        </dl>
      ) : <p>Recording…</p>}
    </div>
  )
}

function Results({ run, protection, lines }: { run: Run; protection: Protection; lines: Line[] }) {
  const { discreteLog: d, readings } = run.result
  const read = readings.filter((r) => r !== null).length
  const steps = [
    { title: `Open the archive in ${run.year}`, detail: `${lines.length} messages and a handshake. Eve has stored everything and understood nothing.` },
    {
      title: 'Break the curve',
      detail: `Alice’s private number is ${d.secret.toLocaleString('en-GB')}. Found with a table of ${d.tableSize.toLocaleString('en-GB')} points and ${d.strides.toLocaleString('en-GB')} strides.`,
    },
    {
      title: 'Rebuild the chat key',
      detail: protection === 'curve'
        ? 'The curve secret was the only ingredient. Eve hashes it, exactly as Alice and Bob did.'
        : 'The key also needs the lattice secret, which breaking the curve does not give her. She tries leaving it blank, repeating the curve secret, and ignoring it.',
    },
    { title: 'Read the messages', detail: read > 0 ? `${read} of ${lines.length} open.` : `0 of ${lines.length} open.` },
  ]
  const done = run.stage === 4
  return (
    <div className="printout">
      <p className="printout-title">{NAMES[protection]}, {run.year}</p>
      <div className="printout-body">
        <ol className="steps">
          {steps.slice(0, run.stage).map((s, i) => (
            <li key={i} className={i === 3 && read > 0 ? 'step step-quake' : 'step'}><h3>{s.title}</h3><p>{s.detail}</p></li>
          ))}
        </ol>
      </div>
      <div aria-live="polite">
        {done && (
          <div className={read > 0 ? 'verdict verdict-quake' : 'verdict verdict-calm'} data-testid="sim-verdict">
            <h3>{read > 0 ? 'Eve reads everything' : 'The curve fell. The messages did not.'}</h3>
            <ol className="readings">
              {readings.map((r, i) => (
                <li key={i}>{lines[i]?.from}: {r !== null ? <q>{r}</q> : <em>still sealed</em>}</li>
              ))}
            </ol>
            <p>{read > 0
              ? 'Nothing went wrong on the day. The chat was private when it was sent, and stopped being private later.'
              : 'Eve really did find Alice’s private number. On its own, it was not enough.'}</p>
          </div>
        )}
      </div>
    </div>
  )
}
