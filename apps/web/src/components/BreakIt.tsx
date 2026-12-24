import type { BugEntry, Cell, DemoResult, DemoStep, Variant } from '@cipherquake/bug-library'
import { useEffect, useRef, useState } from 'react'
import { progressStore } from '../progress.ts'
import { prefersReducedMotion, report } from '../seismo/station.ts'
import { runDemo } from '../worker/client.ts'
import { Choice } from './Choice.tsx'

const STEP_MS = 700
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function SecretGrid({ cells }: { cells: Cell[] }) {
  const count = (state: Cell['state']) => cells.filter((c) => c.state === state).length
  return (
    <figure className="secret">
      <figcaption>
        The attacker’s copy of the secret: {count('right')} right, {count('wrong')} wrong, {count('unknown')} unknown.
        <span className="secret-key"> Solid is right, struck through is wrong. The attacker cannot see which.</span>
      </figcaption>
      <div className="secret-grid" aria-hidden="true">
        {cells.map((c, i) => <span key={i} className={`cell cell-${c.state}`}>{c.value.replace('-', '−')}</span>)}
      </div>
    </figure>
  )
}

type Run =
  | { state: 'idle' }
  | { state: 'running' | 'done'; variant: Variant; seed: number; steps: DemoStep[]; result?: DemoResult }
  | { state: 'failed'; message: string }

export function BreakIt({ bug }: { bug: BugEntry }) {
  const [variant, setVariant] = useState<Variant>('broken')
  const [run, setRun] = useState<Run>({ state: 'idle' })
  const seed = useRef(0)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])

  const start = async () => {
    const thisSeed = ++seed.current
    const base = { variant, seed: thisSeed }
    setRun({ ...base, state: 'running', steps: [] })
    try {
      const { steps, result } = await runDemo(bug.id, variant, String(thisSeed))
      // The computation is already finished. Reveal it at reading speed.
      for (let i = 0; i < steps.length; i++) {
        const step = steps[i]!
        if (!alive.current) return
        setRun({ ...base, state: 'running', steps: steps.slice(0, i + 1) })
        if (step.tremor === 'quake') report('quake', `${bug.title}: ${result.headline.toLowerCase()}`, result.headline)
        else report(step.tremor, step.title)
        if (!prefersReducedMotion()) await wait(STEP_MS)
      }
      if (!alive.current) return
      if (!result.attackSucceeded) report('calm', `${bug.title}: attack failed`, 'Attack failed')
      setRun({ ...base, state: 'done', steps, result })
      if (variant === 'broken' && result.attackSucceeded) progressStore.record(bug.id, { broke: true })
    } catch (error) {
      if (alive.current) setRun({ state: 'failed', message: error instanceof Error ? error.message : 'Unknown problem' })
    }
  }

  const running = run.state === 'running'
  const steps = 'steps' in run ? run.steps : []
  const secret = steps.at(-1)?.secret
  const result = run.state === 'done' ? run.result : undefined

  return (
    <>
      <p className="lead">{bug.demo.setup}</p>
      {bug.demo.caveat && <p className="caveat">{bug.demo.caveat}</p>}
      <div className="controls">
        <Choice
          legend="Code under attack"
          value={variant}
          onChange={setVariant}
          disabled={running}
          options={[{ value: 'broken', label: 'Broken version' }, { value: 'correct', label: 'Correct version' }]}
        />
        <button type="button" className="button button-lamp" onClick={() => void start()} disabled={running}>
          {running ? 'Working' : bug.demo.runLabel}
        </button>
      </div>

      {run.state === 'failed' && (
        <p className="problem" role="alert">The demo stopped: {run.message} Press the button to try again.</p>
      )}

      {'steps' in run && (
        <div className="printout">
          <p className="printout-title">
            {run.variant === 'broken' ? 'Broken version' : 'Correct version'}, run {run.seed}
          </p>
          <div className={secret ? 'printout-body printout-split' : 'printout-body'}>
            <ol className="steps">
              {steps.map((s, i) => (
                <li key={i} className={`step step-${s.tremor}`}>
                  <h3>{s.title}</h3>
                  <p>{s.detail}</p>
                </li>
              ))}
            </ol>
            {secret && <SecretGrid cells={secret} />}
          </div>
          <div aria-live="polite">
            {result && (
              <div className={result.attackSucceeded ? 'verdict verdict-quake' : 'verdict verdict-calm'} data-testid="demo-verdict">
                <h3>{result.headline}</h3>
                <p>{result.detail}</p>
                <dl>
                  {result.facts.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}
                </dl>
                <p className="next-hint">
                  {result.attackSucceeded
                    ? 'Now switch to the correct version and run the same attack.'
                    : run.variant === 'correct' ? 'Same attack, one change to the code. Next, see which tests would have noticed.' : ''}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
