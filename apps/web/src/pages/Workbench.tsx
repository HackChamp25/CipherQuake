import { gcd, powMod } from '@cipherquake/quantum-lab'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { Dial } from '../components/Dial.tsx'
import { report } from '../seismo/station.ts'
import { convergents, inverseOf, lengthOf, mod, reduceStep, timingWins, wrongBits, type Basis, type Vector } from '../workbench/maths.ts'

const percent = (x: number) => `${(x * 100).toFixed(x > 0 && x < 0.1 ? 1 : 0)}%`

function ClockBench() {
  const [hours, setHours] = useState(26)
  const [times, setTimes] = useState(3)
  const undo = inverseOf(times, hours)
  return (
    <div className="bench" data-testid="bench-clock">
      <Dial label="Hours on the clock" value={hours} min={5} max={40} text={String(hours)} onChange={setHours} />
      <Dial label="Multiply by" value={times} min={2} max={12} text={String(times)} onChange={setTimes} />
      <p>7 becomes {times} × 7 = {7 * times}, which the clock shows as <strong>{mod(7 * times, hours)}</strong>.</p>
      <p className="bench-result">
        {undo === null
          ? `Nothing undoes this. ${times} and ${hours} share the factor ${gcd(times, hours)}, so different numbers land on the same hour.`
          : `To undo it, multiply by ${undo}: ${mod(7 * times, hours)} × ${undo} = ${mod(7 * times, hours) * undo}, which is ${mod(7, hours)} on this clock.`}
      </p>
    </div>
  )
}

const primes = [11, 13, 17, 19, 23, 29] as const
function RsaBench() {
  const [p, setP] = useState(1)
  const [q, setQ] = useState(4)
  const [m, setM] = useState(42)
  const [a, b] = [primes[p]!, primes[q]!]
  const [n, phi, e] = [a * b, (a - 1) * (b - 1), 17]
  const d = inverseOf(e, phi)
  const c = powMod(m, e, n)
  return (
    <div className="bench" data-testid="bench-rsa">
      <Dial label="First secret prime" value={p} min={0} max={5} text={String(a)} onChange={setP} />
      <Dial label="Second secret prime" value={q} min={0} max={5} text={String(b)} onChange={setQ} />
      <Dial label="Message" value={m} min={2} max={99} text={String(m)} onChange={setM} />
      {a === b ? (
        <p className="bench-result">Both primes are {a}. Anyone can take a square root, so choose two different ones.</p>
      ) : (
        <>
          <ol>
            <li>Publish n = {a} × {b} = <strong>{n}</strong> and e = {e}.</li>
            <li>Lock: {m}<sup>{e}</sup> mod {n} = <strong>{c}</strong>.</li>
            <li>Only someone who knows both primes can work out d = <strong>{d}</strong>.</li>
            <li>Unlock: {c}<sup>{d}</sup> mod {n} = <strong>{d === null ? '?' : powMod(c, d, n)}</strong>.</li>
          </ol>
          <p className="bench-result">{m >= n ? `The message must be smaller than n, so it came back as ${m % n}.` : `Split ${n} into its primes and the lock is yours. Here that takes seconds.`}</p>
        </>
      )}
    </div>
  )
}

const tangled: Basis[] = [[[8, 6], [5, 5]], [[7, 9], [9, 13]], [[11, 3], [13, 4]], [[6, 10], [9, 13]]]
const REACH = 15
const show = ([x, y]: Vector) => `(${x}, ${y})`

function LatticeBench() {
  const [puzzle, setPuzzle] = useState(0)
  const [basis, setBasis] = useState<Basis>(tangled[0]!)
  const [said, setSaid] = useState('Two long arrows that point almost the same way.')
  const done = reduceStep(basis) === null

  const points = useMemo(() => {
    const [u, v] = tangled[puzzle]!
    const out: Vector[] = []
    for (let i = -60; i <= 60; i++) for (let j = -60; j <= 60; j++) {
      const at: Vector = [i * u[0] + j * v[0], i * u[1] + j * v[1]]
      if (Math.abs(at[0]) <= REACH && Math.abs(at[1]) <= REACH) out.push(at)
    }
    return out
  }, [puzzle])

  const step = () => {
    const next = reduceStep(basis)
    if (!next) return
    setBasis(next.basis)
    setSaid(next.did)
    if (!reduceStep(next.basis)) report('tremor', 'Shortest arrow found', 'Shortest')
  }
  const change = () => {
    const next = (puzzle + 1) % tangled.length
    setPuzzle(next)
    setBasis(tangled[next]!)
    setSaid('A new lattice, badly described.')
  }

  return (
    <div className="bench" data-testid="bench-lattice">
      <svg className="lattice" viewBox={`${-REACH - 1} ${-REACH - 1} ${2 * REACH + 2} ${2 * REACH + 2}`} role="img"
        aria-label={`A grid of points with two arrows, ${show(basis[0])} and ${show(basis[1])}`}>
        {points.map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={-y} r="0.28" />)}
        {basis.map(([x, y], i) => (
          <g key={i} className={i === 0 ? 'arrow arrow-first' : 'arrow'}>
            <line x1="0" y1="0" x2={x} y2={-y} />
            <circle cx={x} cy={-y} r="0.6" />
          </g>
        ))}
      </svg>
      <p>Red arrow {show(basis[0])}, length {lengthOf(basis[0]).toFixed(1)}. Dashed arrow {show(basis[1])}, length {lengthOf(basis[1]).toFixed(1)}.</p>
      <p className="bench-result" aria-live="polite">{said}{done && ' Finished: no arrow in this lattice is shorter than the red one.'}</p>
      <p className="bench-buttons">
        <button type="button" className="button button-ink" onClick={step} aria-disabled={done}>Take one step</button>
        <button type="button" className="button button-paper" onClick={change}>Another lattice</button>
      </p>
    </div>
  )
}

function FractionBench() {
  const [period, setPeriod] = useState(12)
  const [k, setK] = useState(5)
  const part = Math.min(k, period - 1)
  const reading = Math.round((part * 1024) / period)
  const list = convergents(reading, 1024).filter((f) => f.bottom < 32)
  const found = list.at(-1)!.bottom
  return (
    <div className="bench" data-testid="bench-fractions">
      <Dial label="Hidden period" value={period} min={3} max={30} text={String(period)} onChange={setPeriod} />
      <Dial label="Which spike the machine landed on" value={part} min={1} max={period - 1} text={String(part)} onChange={setK} />
      <p>The machine shows <strong>{reading}</strong> out of 1024. Simple fractions close to that:</p>
      <p className="equations">{list.map((f) => `${f.top}/${f.bottom}`).join('  ')}</p>
      <p className="bench-result">
        {found === period
          ? `The last bottom number is ${found}. That is the hidden period.`
          : `The last bottom number is ${found}, not ${period}. ${part} and ${period} share a factor, so part of the answer cancelled. Run the machine again.`}
      </p>
    </div>
  )
}

function TimingBench() {
  const [power, setPower] = useState(2)
  const samples = 2 ** power
  const wins = useMemo(() => timingWins(samples), [samples])
  return (
    <div className="bench" data-testid="bench-timing">
      <Dial label="Measurements of each kind" value={power} min={0} max={12} text={samples.toLocaleString('en-GB')} onChange={setPower} />
      <p>A secret 1 takes one cycle longer than a secret 0. Each measurement is off by about ten cycles.</p>
      <div className="meter" aria-hidden="true"><div style={{ width: percent(wins) }} /></div>
      <p className="bench-result">In 100 simulated attacks, the spy was right {percent(wins)} of the time. {wins < 0.75 ? 'Not much better than a coin.' : wins < 0.97 ? 'The secret is showing.' : 'The noise hides nothing now.'}</p>
    </div>
  )
}

function NoiseBench() {
  const [size, setSize] = useState(2)
  const wrong = useMemo(() => wrongBits(size), [size])
  return (
    <div className="bench" data-testid="bench-noise">
      <Dial label="Size of the noise" value={size} min={0} max={20} text={size === 0 ? 'none' : `-${size} to ${size}`} onChange={setSize} />
      <div className="meter" aria-hidden="true"><div style={{ width: percent(wrong * 2) }} /></div>
      <p>Out of 2,000 bits, {Math.round(wrong * 2000)} came out wrong.</p>
      <p className="bench-result">
        {size === 0 ? 'Perfect, and worthless. Without noise, school algebra finds the secret.'
          : wrong === 0 ? 'No mistakes seen. The noise hides the secret and the message still gets through.'
          : wrong < 0.01 ? 'A few mistakes. Each failure tells an attacker a little about the key.'
          : 'Too much. The noise is drowning the message itself.'}
      </p>
    </div>
  )
}

function Experiment({ id, title, children, bench, tries }: { id: string; title: string; children: ReactNode; bench: ReactNode; tries: [string, string][] }) {
  return (
    <section id={id} className="lesson-bench experiment" aria-labelledby={`${id}-title`}>
      <div className="lesson-text">
        <h2 id={`${id}-title`}>{title}</h2>
        {children}
        <p>Use it in the Arena: {tries.map(([to, name], i) => <span key={to}>{i > 0 && ', '}<Link to={`/arena/${to}`}>{name}</Link></span>)}.</p>
      </div>
      {bench}
    </section>
  )
}

const jumps = [['clock', 'Clocks'], ['rsa', 'RSA'], ['lattice', 'Lattices'], ['noise', 'Noise'], ['fractions', 'Fractions'], ['timing', 'Timing']] as const

export function WorkbenchPage() {
  const { hash } = useLocation()
  // Arena pages link straight to one experiment. Wait a frame, because the layout scrolls to the top first.
  useEffect(() => {
    if (!hash) return
    const frame = requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView())
    return () => cancelAnimationFrame(frame)
  }, [hash])

  return (
    <div className="page">
      <header className="page-head">
        <h1>The Workbench</h1>
        <p className="lead">Six ideas that break most of the locks in the Arena. Move things, and see what happens. All the sums are real, and small enough to check.</p>
      </header>
      <nav className="section-nav bench-nav" aria-label="Experiments">
        <ol>{jumps.map(([id, name]) => <li key={id}><a href={`#${id}`}>{name}</a></li>)}</ol>
      </nav>

      <Experiment id="clock" title="Arithmetic on a clock" bench={<ClockBench />} tries={[['clockwork', 'Clockwork'], ['many-small-clocks', 'Many Small Clocks']]}>
        <p>Nearly all public-key cryptography counts on a clock: pass the top and you start again. Multiplying scrambles the hours, and division means finding the number that unscrambles them.</p>
        <p>Try 26 hours and multiply by 4. Then try 29 hours, a prime, where every multiplication can be undone.</p>
      </Experiment>
      <Experiment id="rsa" title="Build a tiny RSA lock" bench={<RsaBench />} tries={[['pocket-rsa', 'Pocket RSA'], ['no-padding', 'Nothing Added'], ['shared-primes', 'Born at the Same Moment']]}>
        <p>Two primes make a public number. Anyone can lock with it, but unlocking needs the primes.</p>
        <p>Every RSA challenge in the Arena is a different way of getting one of those primes, or of not needing it.</p>
      </Experiment>
      <Experiment id="lattice" title="Untangle a lattice" bench={<LatticeBench />} tries={[['first-reduction', 'First Reduction'], ['backpack', 'Backpack'], ['short-nonces', 'A Little Short']]}>
        <p>A lattice is an endless grid of points. The same grid can be described by two short, tidy arrows or by two long ones that nearly overlap. Going from long to short means finding secrets.</p>
        <p>In two dimensions these steps always find the shortest arrow. LLL carries the idea to higher dimensions, where it finds fairly short arrows. In hundreds of dimensions, nobody knows a fast way to the shortest. Post-quantum locks such as ML-KEM rest on that.</p>
      </Experiment>
      <Experiment id="noise" title="How much noise is enough?" bench={<NoiseBench />} tries={[['almost-equations', 'Almost Equations'], ['missing-noise', 'The Missing Noise'], ['only-the-failures', 'Only the Failures']]}>
        <p>Lattice encryption adds small errors on purpose. Too few and the secret is exposed. Too many and the message is lost.</p>
        <p>This simulates the error in a toy scheme with 32 secret numbers, and counts the bits that decrypt wrongly. Find the edge.</p>
      </Experiment>
      <Experiment id="fractions" title="Find a period with fractions" bench={<FractionBench />} tries={[['quantum-echo', 'Quantum Echo']]}>
        <p>Shor’s algorithm never shows the period directly. It shows a number close to a fraction of it. Continued fractions turn that number back into the period.</p>
        <p>Choose period 12 and spike 6. Six twelfths is just a half, so the period hides, and a real machine would have to run again.</p>
      </Experiment>
      <Experiment id="timing" title="Hear a whisper in the noise" bench={<TimingBench />} tries={[['slow-division', 'Slow Division'], ['listening-in', 'Listening In'], ['masked-ball', 'Masked Ball']]}>
        <p>A tiny difference in time seems safe when every measurement is far noisier. It is not. Random errors cancel when you average, and the difference stays.</p>
        <p>Four times as many measurements halve the noise. That is why “too small to measure” is never a defence.</p>
      </Experiment>
    </div>
  )
}
