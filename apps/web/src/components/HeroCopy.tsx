import { bugs } from '@cipherquake/bug-library'
import { useState } from 'react'
import { Link } from 'react-router'
import { report } from '../seismo/station.ts'
import { runDemo } from '../worker/client.ts'

/** The hero's button runs a real attack from the Museum, so the needle has a reason to move. */
export function HeroCopy() {
  const [turn, setTurn] = useState(0)
  const [busy, setBusy] = useState(false)
  const [outcome, setOutcome] = useState<{ id: string; title: string; headline: string } | 'failed' | null>(null)

  const trigger = async () => {
    const bug = bugs[turn % bugs.length]!
    setBusy(true)
    try {
      const { result } = await runDemo(bug.id, 'broken', `hero-${turn}`)
      report(result.attackSucceeded ? 'quake' : 'calm', `${bug.title}: ${result.headline.toLowerCase()}`, bug.title)
      setOutcome({ id: bug.id, title: bug.title, headline: result.headline })
      setTurn(turn + 1)
    } catch {
      setOutcome('failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="hero">
      <h1>Feel the quantum shock before it hits</h1>
      <p className="hero-lead">
        A seismology lab for cryptography. Trigger real post-quantum bugs in miniature, and watch the needle.
      </p>
      <div className="hero-actions">
        <Link to="/museum" className="button button-ink">Visit the Museum</Link>
        <button type="button" className="button button-paper" onClick={() => void trigger()} disabled={busy}>
          Trigger a quake
        </button>
      </div>
      <p className="hero-outcome" aria-live="polite">
        {outcome === 'failed' && 'The background worker did not start. Reload the page to try again.'}
        {outcome && outcome !== 'failed' && (
          <>{outcome.headline}, for real, against our toy crypto. <Link to={`/museum/${outcome.id}`}>See how {outcome.title} works</Link></>
        )}
      </p>
    </div>
  )
}
