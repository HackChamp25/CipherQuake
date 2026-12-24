import { bugs, findBug, type BugEntry } from '@cipherquake/bug-library'
import { Link, useParams } from 'react-router'
import { BreakIt } from '../components/BreakIt.tsx'
import { CatchIt } from '../components/CatchIt.tsx'
import { CodeCompare } from '../components/CodeCompare.tsx'
import { Cites, SourceList } from '../components/Sources.tsx'
import { isComplete, useProgress } from '../progress.ts'
import { NotFoundPage } from './NotFound.tsx'

const sections = [
  { id: 'story', name: 'The story' },
  { id: 'code', name: 'The code' },
  { id: 'break', name: 'Break it' },
  { id: 'catch', name: 'Catch it' },
  { id: 'lesson', name: 'The lesson' },
]

export function ExhibitPage() {
  const { id = '' } = useParams()
  const bug = findBug(id)
  // The key gives each exhibit fresh demo state when you move to the next one.
  return bug ? <Exhibit key={bug.id} bug={bug} /> : <NotFoundPage />
}

function Exhibit({ bug }: { bug: BugEntry }) {
  const progress = useProgress()[bug.id]
  const next = bugs[(bugs.indexOf(bug) + 1) % bugs.length]!

  return (
    <article className="page exhibit">
      <header className="page-head">
        <h1>{bug.title}</h1>
        <p className="lead">{bug.summary}</p>
        <dl className="particulars">
          <div><dt>When</dt><dd>{bug.when}</dd></div>
          <div><dt>Affected</dt><dd>{bug.affected.map((a) => <span key={a}>{a}</span>)}</dd></div>
          <div><dt>Severity</dt><dd><strong>{bug.severity.level}.</strong> {bug.severity.basis}</dd></div>
        </dl>
      </header>

      <nav className="section-nav" aria-label="Exhibit sections">
        <ol>{sections.map((s) => <li key={s.id}><a href={`#${s.id}`}>{s.name}</a></li>)}</ol>
      </nav>

      <div className="exhibit-body">
        <section id="story" aria-labelledby="story-title">
          <h2 id="story-title">The story</h2>
          <div className="prose">
            {bug.story.map((p) => <p key={p.text}>{p.text} <Cites ids={p.sources} sources={bug.sources} /></p>)}
          </div>
        </section>

        <section id="code" aria-labelledby="code-title">
          <h2 id="code-title">The code</h2>
          <CodeCompare code={bug.code} />
        </section>

        <section id="break" aria-labelledby="break-title">
          <h2 id="break-title">Break it</h2>
          <BreakIt bug={bug} />
        </section>

        <section id="catch" aria-labelledby="catch-title">
          <h2 id="catch-title">Catch it</h2>
          <CatchIt bug={bug} />
        </section>

        <section id="lesson" aria-labelledby="lesson-title">
          <h2 id="lesson-title">The lesson</h2>
          <p className="takeaway">{bug.takeaway}</p>
          <div className="prose">
            <p>{bug.fix.text} <Cites ids={bug.fix.sources} sources={bug.sources} /></p>
            <details>
              <summary>The bug in technical terms</summary>
              <p>{bug.technical}</p>
            </details>
          </div>
          <p className="completion" role="status">
            {isComplete(progress)
              ? '✓ Exhibit completed. You broke it and you caught it.'
              : `To complete this exhibit: ${[!progress?.broke && 'break the broken version', !progress?.caught && 'run a test that catches it'].filter(Boolean).join(', then ')}.`}
          </p>
          <p className="onward">
            <Link className="button button-lamp" to={`/museum/${next.id}`}>Next exhibit: {next.title}</Link>
            <Link to="/museum">Back to all exhibits</Link>
          </p>
          <h3>Sources</h3>
          <SourceList sources={bug.sources} />
        </section>
      </div>
    </article>
  )
}
