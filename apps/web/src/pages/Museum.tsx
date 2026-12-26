import { bugs } from '@cipherquake/bug-library'
import { Link } from 'react-router'
import { isComplete, progressStore, useProgress, useProgressSaved, type ExhibitProgress } from '../progress.ts'

const visitText = (p: ExhibitProgress | undefined) =>
  isComplete(p) ? '✓ Completed' : p?.broke ? 'Broken, not yet caught' : p?.caught ? 'Caught, not yet broken' : 'Not visited'

export function MuseumPage() {
  const progress = useProgress()
  const saved = useProgressSaved()
  const done = bugs.filter((b) => isComplete(progress[b.id])).length
  const started = Object.keys(progress).length > 0

  return (
    <div className="page">
      <header className="page-head">
        <h1>Museum of things that shook</h1>
        <p className="lead">
          Nine exhibits, each built on a real mistake in cryptographic code. In each exhibit you attack a small working copy, then look for the test that would have caught it.
        </p>
      </header>

      <div className="tally">
        <p>
          <strong>{done} of {bugs.length}</strong> exhibits completed. To complete one, break it and then catch it.
          {!saved && ' Your browser is blocking storage, so progress lasts until you close this tab.'}
        </p>
        {started && <button type="button" className="quiet-button" onClick={progressStore.clear}>Clear progress</button>}
      </div>

      <ol className="catalogue">
        {bugs.map((b) => (
          <li key={b.id}>
            <Link to={`/museum/${b.id}`} className="record">
              <span className="record-year">{b.year}</span>
              <span className="record-main">
                <span className="record-title">{b.title}</span>
                <span className="record-tagline">{b.tagline}</span>
              </span>
              <span className="record-severity">{b.severity.level} severity</span>
              <span className={isComplete(progress[b.id]) ? 'record-visit record-done' : 'record-visit'}>{visitText(progress[b.id])}</span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  )
}
