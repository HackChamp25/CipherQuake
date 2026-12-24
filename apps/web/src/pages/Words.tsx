import { useState } from 'react'
import { Link } from 'react-router'
import { pages } from '../routes.ts'
import { wordGroups } from '../words.ts'

const plain = (text: string) => text.toLowerCase().replaceAll('’', "'").replaceAll('-', ' ')
const pageName = (path: string) => pages.find((p) => p.path === path)!.title.split(' | ')[0]

export function WordsPage() {
  const [query, setQuery] = useState('')
  const needle = plain(query.trim())
  const groups = wordGroups
    .map((g) => ({ ...g, words: g.words.filter((w) => plain(`${w.term} ${w.also ?? ''} ${w.meaning}`).includes(needle)) }))
    .filter((g) => g.words.length > 0)
  const found = groups.reduce((sum, g) => sum + g.words.length, 0)

  return (
    <div className="page words">
      <header className="page-head">
        <h1>What the words mean</h1>
        <p className="lead">Cryptography has a lot of jargon. Here it is in plain language, often with a place on this site to see the idea at work.</p>
      </header>
      <div className="words-search">
        <label htmlFor="word-search">Find a word</label>
        <input id="word-search" type="search" value={query} autoComplete="off" onChange={(e) => setQuery(e.target.value)} />
        <p role="status">{found === 0 ? 'Nothing matches. Try a shorter word.' : `${found} ${found === 1 ? 'word' : 'words'}`}</p>
      </div>
      {groups.map((g) => (
        <section key={g.title} className="word-group" aria-label={g.title}>
          <h2>{g.title}</h2>
          <dl>
            {g.words.map((w) => (
              <div key={w.term} className="word">
                <dt>{w.term}</dt>
                <dd>
                  <p>{w.meaning}</p>
                  {w.like && <p className="word-like">Think of it as: {w.like}</p>}
                  {w.see && <p><Link to={w.see}>See it: {pageName(w.see)}</Link></p>}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  )
}
