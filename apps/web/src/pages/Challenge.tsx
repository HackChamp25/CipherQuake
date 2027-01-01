import { challenges, findChallenge, isFlag, type Challenge } from '@cipherquake/arena'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { arenaStore, useArena } from '../arena-progress.ts'
import { SourceList } from '../components/Sources.tsx'
import { report } from '../seismo/station.ts'
import { NotFoundPage } from './NotFound.tsx'

// Each listing is its own small file, loaded when its page opens.
const listings = import.meta.glob<string>('../../../../packages/arena/handouts/*/challenge.py', { query: '?raw', import: 'default' })
const SOLUTIONS = 'https://github.com/HackChamp25/CipherQuake/blob/main/packages/arena/solutions'

export function ChallengePage() {
  const { id = '' } = useParams()
  const challenge = findChallenge(id)
  return challenge ? <Lock key={challenge.id} challenge={challenge} /> : <NotFoundPage />
}

function Listing({ id }: { id: string }) {
  const [code, setCode] = useState<string | null>(null)
  useEffect(() => {
    let open = true
    listings[`../../../../packages/arena/handouts/${id}/challenge.py`]?.().then(
      (text) => { if (open) setCode(text.trimEnd()) },
      () => { if (open) setCode('# The listing did not load. It is also in the download.') },
    )
    return () => { open = false }
  }, [id])
  return (
    <figure className="listing">
      <figcaption>challenge.py</figcaption>
      <pre tabIndex={0} aria-label="challenge.py, code"><code className="arena-code">{code ?? 'Loading…'}</code></pre>
    </figure>
  )
}

function Lock({ challenge }: { challenge: Challenge }) {
  const entry = useArena()[challenge.id]
  const [guess, setGuess] = useState('')
  const [wrong, setWrong] = useState(false)
  const shown = entry?.hints ?? 0
  const solved = entry?.solved ?? false
  const next = challenges[(challenges.indexOf(challenge) + 1) % challenges.length]!

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (isFlag(challenge.id, guess)) {
      setWrong(false)
      arenaStore.record(challenge.id, { solved: true })
      report('quake', `Quake: you broke ${challenge.title}`, challenge.title)
    } else {
      setWrong(true)
      report('calm', `Calm: ${challenge.title} holds`)
    }
  }

  return (
    <article className="page">
      <header className="page-head">
        <h1>{challenge.title}</h1>
        <p className="lead">{challenge.tagline}</p>
        <dl className="particulars">
          <div><dt>Level</dt><dd>{challenge.level}</dd></div>
          <div><dt>Topic</dt><dd>{challenge.topic}</dd></div>
          <div><dt>Status</dt><dd>{solved ? '✓ Solved' : 'Not solved'}</dd></div>
        </dl>
      </header>

      <div className="exhibit-body">
        <section aria-labelledby="brief-title">
          <h2 id="brief-title">The lock</h2>
          <div className="prose">
            <p>{challenge.brief}</p>
            <p><strong>Your task:</strong> {challenge.goal}</p>
            <p><a className="button button-lamp" href={`/arena/${challenge.id}.zip`} download>Download the challenge</a></p>
            <p className="note">Unpack it, open the folder and run <code>python attack.py</code>. That file is yours to finish. challenge.py made the lock, output.json is what you captured, and toolkit.py has helpers such as unseal, solve_mod and lll.</p>
          </div>
          {challenge.bench && <p>New to the idea? <Link to={`/workbench#${challenge.bench}`}>Try it on the Workbench</Link> first.</p>}
          <Listing id={challenge.id} />
        </section>

        <section aria-labelledby="hints-title">
          <h2 id="hints-title">Hints</h2>
          <ol className="arena-hints" aria-live="polite">
            {challenge.hints.slice(0, shown).map((h) => <li key={h}>{h}</li>)}
          </ol>
          {shown < 3
            ? <p><button type="button" className="button button-outline" onClick={() => arenaStore.record(challenge.id, { hints: shown + 1 })}>Show hint {shown + 1} of 3</button></p>
            : <p className="note">That was the last hint.</p>}
        </section>

        <section aria-labelledby="flag-title">
          <h2 id="flag-title">The flag</h2>
          <form className="arena-flag" onSubmit={submit}>
            <label htmlFor="flag">Your flag</label>
            <input id="flag" value={guess} onChange={(e) => { setGuess(e.target.value); setWrong(false) }} placeholder="cq{…}" autoComplete="off" autoCapitalize="off" spellCheck={false} required />
            <button type="submit" className="button button-lamp">Check the flag</button>
          </form>
          <p role="status" className={wrong ? 'problem' : 'completion'}>
            {wrong ? 'Not the flag. Include cq{ and }, and check for stray characters.' : solved ? '✓ Solved. The lock is open.' : ''}
          </p>
        </section>

        <section aria-labelledby="after-title">
          <h2 id="after-title">What broke, and why</h2>
          {solved || entry?.gaveUp ? (
            <div className="prose" data-testid="debrief">
              <h3>The attack</h3>
              <p>{challenge.attack}</p>
              <h3>The defence</h3>
              <p>{challenge.defence}</p>
              <p><a href={`${SOLUTIONS}/${challenge.id}.py`}>Read our solution in Python</a>{challenge.see && <>, or visit <Link to={challenge.see.path}>{challenge.see.label}</Link></>}.</p>
              {challenge.sources && <><h3>Sources</h3><SourceList sources={challenge.sources} /></>}
            </div>
          ) : (
            <div className="prose">
              <p>This opens when you solve the challenge. Stuck for good? Reading the answer is also a way to learn.</p>
              <p><button type="button" className="quiet-button" onClick={() => arenaStore.record(challenge.id, { gaveUp: true })}>Show me the answer</button></p>
            </div>
          )}
          <p className="onward">
            <Link className="button button-lamp" to={`/arena/${next.id}`}>Next challenge: {next.title}</Link>
            <Link to="/arena">Back to all challenges</Link>
          </p>
        </section>
      </div>
    </article>
  )
}
