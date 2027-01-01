import { challenges, levels, type Challenge, type Level } from '@cipherquake/arena'
import { useState } from 'react'
import { Link } from 'react-router'
import { Choice } from '../components/Choice.tsx'
import { arenaStore, useArena, useArenaSaved, type ArenaEntry } from '../arena-progress.ts'

const about: Record<Level, string> = {
  Beginner: 'No cryptography needed. A little Python and some curiosity will do.',
  Intermediate: 'Sound ideas, used wrongly. One good observation opens each lock.',
  Advanced: 'Lattices, hash chains and the classical half of quantum algorithms.',
  Expert: 'Side channels and statistics. The secret leaks, but you have to listen.',
  God: 'Noise, chains of small mistakes and secrets with a shape. Bring patience.',
}

const visitText = (e: ArenaEntry | undefined) =>
  e?.solved ? '✓ Solved' : e?.gaveUp ? 'Answer seen' : e?.hints ? `${e.hints} of 3 hints used` : 'Not solved'

export function ArenaPage() {
  const progress = useArena()
  const saved = useArenaSaved()
  const [era, setEra] = useState<'all' | Challenge['era']>('all')
  const shown = challenges.filter((c) => era === 'all' || c.era === era)
  const next = shown.find((c) => !progress[c.id]?.solved)
  const done = challenges.filter((c) => progress[c.id]?.solved).length

  return (
    <div className="page">
      <header className="page-head">
        <h1>Break it yourself</h1>
        <p className="lead">
          {challenges.length} locks, from your first cipher to power traces and lattice signatures. The Museum shows you an attack. Here you write it.
        </p>
      </header>

      <section className="arena-how" aria-labelledby="how-title">
        <h2 id="how-title">How it works</h2>
        <ol>
          <li><strong>Download</strong> a challenge. It holds the code that made the lock, the data you captured, a small toolkit and a file to start from.</li>
          <li><strong>Write the attack</strong> on your own computer. Python 3.8 or later is enough, with nothing to install.</li>
          <li><strong>Bring back the flag.</strong> It looks like <code>cq{'{some_words}'}</code>. Then read how the attack works and how to stop it.</li>
        </ol>
        <p className="note">
          Rusty on the maths? <Link to="/workbench">Play with the six key ideas on the Workbench</Link>. This is for learning, not for prizes. The full solutions are in our public source code, so you can only cheat yourself.
          Every lock is a small or deliberately broken teaching version.
        </p>
      </section>

      <div className="tally">
        <p>
          <strong>{done} of {challenges.length}</strong> challenges solved.
          {!saved && ' Your browser is blocking storage, so progress lasts until you close this tab.'}
        </p>
        {Object.keys(progress).length > 0 && <button type="button" className="quiet-button" onClick={arenaStore.clear}>Clear progress</button>}
      </div>

      <div className="arena-tools">
        <Choice legend="Show" value={era} onChange={setEra} options={[{ value: 'all', label: 'All' }, { value: 'classical', label: 'Classical' }, { value: 'quantum', label: 'Quantum era' }]} />
        {next
          ? <Link className="button button-lamp" to={`/arena/${next.id}`}>{done ? 'Next for you' : 'Start with'}: {next.title}</Link>
          : <p><strong>You have solved them all.</strong> Now <a href="https://github.com/HackChamp25/CipherQuake/blob/main/CONTRIBUTING.md#add-an-arena-challenge">build one for the rest of us</a>.</p>}
      </div>

      {levels.map((level) => (
        <section key={level} className="arena-level" aria-labelledby={`level-${level}`}>
          <h2 id={`level-${level}`}>{level}</h2>
          <p>{about[level]}</p>
          <ol className="catalogue">
            {shown.filter((c) => c.level === level).map((c) => (
              <li key={c.id}>
                <Link to={`/arena/${c.id}`} className="record arena-record">
                  <span className="record-main">
                    <span className="record-title">{c.title}</span>
                    <span className="record-tagline">{c.tagline}</span>
                  </span>
                  <span className="record-severity">{c.topic}</span>
                  <span className={progress[c.id]?.solved ? 'record-visit record-done' : 'record-visit'}>{visitText(progress[c.id])}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  )
}
