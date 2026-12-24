import type { Source } from '@cipherquake/bug-library'

/** Numbered links after a claim. Numbers match the list at the end of the page. */
export function Cites({ ids, sources }: { ids: string[]; sources: Source[] }) {
  return (
    <span className="cites">
      {ids.map((id) => {
        const index = sources.findIndex((s) => s.id === id)
        const source = sources[index]
        return source && (
          <a key={id} href={source.url} title={source.title} aria-label={`Source ${index + 1}: ${source.title}`}>
            {index + 1}
          </a>
        )
      })}
    </span>
  )
}

export function SourceList({ sources }: { sources: Source[] }) {
  return (
    <ol className="source-list">
      {sources.map((s) => <li key={s.id}><a href={s.url}>{s.title}</a></li>)}
    </ol>
  )
}
