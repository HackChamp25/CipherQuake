import type { BugEntry } from '@cipherquake/bug-library'
import { useState } from 'react'
import { progressStore } from '../progress.ts'
import { report } from '../seismo/station.ts'
import { runTest } from '../worker/client.ts'
import type { TestReport } from '../worker/protocol.ts'

export function CatchIt({ bug }: { bug: BugEntry }) {
  const [reports, setReports] = useState<Record<string, TestReport | 'running' | 'failed'>>({})
  const put = (id: string, r: TestReport | 'running' | 'failed') => setReports((all) => ({ ...all, [id]: r }))

  const run = async (testId: string, name: string) => {
    put(testId, 'running')
    try {
      const result = await runTest(bug.id, testId)
      put(testId, result)
      if (result.onBroken.passed) report('calm', `${name}: bug missed`, 'Bug missed')
      else {
        report('tremor', `${name}: bug caught`, 'Bug caught')
        progressStore.record(bug.id, { caught: true })
      }
    } catch {
      put(testId, 'failed')
    }
  }

  return (
    <>
      <p className="lead">
        The broken code is in place. Which of these tests would have noticed? Pick one and it runs for real, against the broken code and then the correct code.
      </p>
      <ul className="tests">
        {bug.tests.map((t) => {
          const r = reports[t.id]
          const done = typeof r === 'object' ? r : null
          const label = r === 'running' ? 'Running' : done ? 'Run again' : 'Run test'
          return (
            <li key={t.id} className="test">
              <div className="test-head">
                <h3>{t.name}</h3>
                <p>{t.description}</p>
              </div>
              <button type="button" className="button button-outline" aria-label={`${label}: ${t.name}`}
                onClick={() => void run(t.id, t.name)} disabled={r === 'running'}>
                {label}
              </button>
              <div className="test-result" aria-live="polite">
                {r === 'failed' && <p className="problem">The test could not run. Try again.</p>}
                {done && (
                  <div className={done.onBroken.passed ? 'outcome outcome-missed' : 'outcome outcome-caught'} data-testid={`outcome-${t.id}`}>
                    <p className="outcome-title">{done.onBroken.passed ? '✗ Bug missed' : '✓ Bug caught'}</p>
                    <dl>
                      <div><dt>Broken code: test {done.onBroken.passed ? 'passes' : 'fails'}</dt><dd>{done.onBroken.detail}</dd></div>
                      <div><dt>Correct code: test {done.onCorrect.passed ? 'passes' : 'fails'}</dt><dd>{done.onCorrect.detail}</dd></div>
                    </dl>
                    <p>{t.why}</p>
                  </div>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}
