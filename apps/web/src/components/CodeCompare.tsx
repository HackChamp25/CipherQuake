import type { BugEntry, CodeListing } from '@cipherquake/bug-library'
import { useState } from 'react'
import { Choice } from './Choice.tsx'

function Listing({ title, listing, kind }: { title: string; listing: CodeListing; kind: 'correct' | 'broken' }) {
  return (
    <figure className={`listing listing-${kind}`}>
      <figcaption>{title}</figcaption>
      <pre tabIndex={0} aria-label={`${title}, code`}>
        <code>
          {listing.code.split('\n').map((line, i) => {
            const marked = listing.highlight.includes(i + 1)
            return (
              <span key={i} className={marked ? 'line line-marked' : 'line'}>
                <span className="line-number" aria-hidden="true">{marked ? '▸' : ''}{i + 1}</span>
                <span>{line || ' '}{'\n'}</span>
              </span>
            )
          })}
        </code>
      </pre>
    </figure>
  )
}

export function CodeCompare({ code }: { code: BugEntry['code'] }) {
  const [level, setLevel] = useState<'simple' | 'technical'>('simple')
  return (
    <>
      <p className="note">{code.language}. Written for this exhibit, not copied from the affected software. Marked lines (▸) are the ones that matter.</p>
      <div className="listings">
        <Listing title="Correct" listing={code.correct} kind="correct" />
        <Listing title="Broken" listing={code.broken} kind="broken" />
      </div>
      <div className="explain">
        <Choice
          legend="Explanation"
          value={level}
          onChange={setLevel}
          options={[{ value: 'simple', label: 'Explain simply' }, { value: 'technical', label: 'Explain technically' }]}
        />
        <p aria-live="polite">{level === 'simple' ? code.simple : code.technical}</p>
      </div>
    </>
  )
}
