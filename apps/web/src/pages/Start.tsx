import { powMod } from '@cipherquake/quantum-lab'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Choice } from '../components/Choice.tsx'
import { Dial } from '../components/Dial.tsx'
import { report } from '../seismo/station.ts'

/** Real Diffie-Hellman, with numbers small enough to check by hand. */
function SharedSecret() {
  const [alice, setAlice] = useState(6)
  const [bob, setBob] = useState(15)
  const [fromAlice, fromBob] = [powMod(5, alice, 23), powMod(5, bob, 23)]
  return (
    <div className="bench" data-testid="shared-secret">
      <Dial label="Alice’s private number" value={alice} min={2} max={21} text={String(alice)} onChange={setAlice} />
      <Dial label="Bob’s private number" value={bob} min={2} max={21} text={String(bob)} onChange={setBob} />
      <ol>
        <li>Alice multiplies {alice} fives together, divides by 23 and sends the remainder: <strong>{fromAlice}</strong>.</li>
        <li>Bob does the same with {bob} fives and sends <strong>{fromBob}</strong>.</li>
        <li>Alice repeats the trick on Bob’s number and gets <strong>{powMod(fromBob, alice, 23)}</strong>.</li>
        <li>Bob repeats it on Alice’s number and gets <strong>{powMod(fromAlice, bob, 23)}</strong>.</li>
      </ol>
      <p className="bench-result">Both now hold {powMod(fromBob, alice, 23)}. A listener saw only 5, 23, {fromAlice} and {fromBob}.</p>
    </div>
  )
}

/** Solve 2a + b = p and a + 3b = q as if both were exact. */
function NoisyEquations() {
  const [noisy, setNoisy] = useState(false)
  const [p, q] = noisy ? [8, 10] : [7, 11]
  const [a, b] = [(3 * p - q) / 5, (2 * q - p) / 5]
  return (
    <div className="bench" data-testid="noise">
      <Choice legend="The clues" value={noisy ? 'noisy' : 'exact'} options={[{ value: 'exact', label: 'Exact' }, { value: 'noisy', label: 'Slightly wrong' }]} onChange={(v) => setNoisy(v === 'noisy')} />
      <p className="equations">2a + b {noisy ? '≈' : '='} {p}<br />a + 3b {noisy ? '≈' : '='} {q}</p>
      <p className="bench-result">School algebra says a = {a} and b = {b}. {noisy ? 'The secret is still 2 and 3, so that is wrong.' : 'Correct. That is the secret.'}</p>
    </div>
  )
}

interface Question { ask: string; options: string[]; answer: number; why: string }
const questions: Question[] = [
  { ask: 'Why worry now, if no dangerous quantum computer exists?', options: ['It could unlock today’s recordings later', 'It already reads everything', 'Computers will stop working'], answer: 0, why: 'Traffic can be recorded today and decrypted whenever the machine arrives.' },
  { ask: 'What does a large quantum computer threaten most?', options: ['Every kind of encryption equally', 'Public-key methods such as RSA', 'Only weak passwords'], answer: 1, why: 'Shor’s algorithm works on RSA and elliptic curves. Symmetric encryption with long keys has no such weakness.' },
  { ask: 'What hides the secret in lattice cryptography?', options: ['A longer password', 'Small random errors', 'A quantum chip'], answer: 1, why: 'Slightly wrong clues, in huge numbers, are hard to untangle.' },
  { ask: 'Your program encrypts and decrypts correctly. Is it safe?', options: ['Yes, it works', 'Only if it is fast', 'Not necessarily'], answer: 2, why: 'Most Museum bugs lived in code that seemed to work perfectly.' },
  { ask: 'Why use an old method and a new one together?', options: ['An attacker must break both', 'It makes files smaller', 'The law requires it'], answer: 0, why: 'If one falls, the other still holds.' },
]

function Quiz() {
  const [picked, setPicked] = useState<(number | null)[]>(questions.map(() => null))
  const answered = picked.filter((p) => p !== null).length
  const right = picked.filter((p, i) => p === questions[i]!.answer).length

  const pick = (i: number, option: number) => {
    setPicked(picked.map((p, j) => (j === i ? option : p)))
    const correct = option === questions[i]!.answer
    report(correct ? 'calm' : 'tremor', correct ? 'Correct answer' : 'Not that one', correct ? 'Correct' : 'Try again')
  }

  return (
    <section className="quiz" aria-labelledby="quiz-title">
      <h2 id="quiz-title">Check yourself</h2>
      {questions.map((q, i) => (
        // Not a fieldset: WebKit can keep a legend at its old width when the window shrinks.
        <div key={q.ask} className="quiz-question" role="radiogroup" aria-labelledby={`q${i}`}>
          <h3 id={`q${i}`}>{q.ask}</h3>
          {q.options.map((option, j) => (
            <label key={option}><input type="radio" name={`q${i}`} checked={picked[i] === j} onChange={() => pick(i, j)} /> {option}</label>
          ))}
          <p aria-live="polite">{picked[i] !== null && <><strong>{picked[i] === q.answer ? 'Correct.' : 'Not that one.'}</strong> {picked[i] === q.answer ? q.why : 'Have another go.'}</>}</p>
        </div>
      ))}
      <p className="quiz-score" data-testid="quiz-score" aria-live="polite">{answered === questions.length ? `${right} of ${questions.length} correct.${right === questions.length ? ' You can explain this to someone now.' : ''}` : `${answered} of ${questions.length} answered`}</p>
    </section>
  )
}

function Lesson({ title, to, link, children, bench }: { title: string; to?: string; link?: string; children: ReactNode; bench?: ReactNode }) {
  return (
    <li className={bench ? 'lesson lesson-bench' : 'lesson'}>
      <div className="lesson-text">
        <h2>{title}</h2>
        {children}
        {to && <p><Link className="button button-outline" to={to}>{link}</Link></p>}
      </div>
      {bench}
    </li>
  )
}

export function StartPage() {
  return (
    <div className="page start">
      <header className="page-head">
        <h1>Start here</h1>
        <p className="lead">Seven short lessons, no maths background needed. Most let you try the idea yourself. If a word is new, <Link to="/words">look it up in plain language</Link>.</p>
      </header>

      <ol className="lessons">
        <Lesson title="Everything private runs on keys">
          <p>When you open your bank’s website, your browser scrambles what it sends so that strangers in the middle see noise. A secret number, the key, does the scrambling and the unscrambling.</p>
          <p>That leaves one awkward question. How do you and the bank agree on a key when you have never met, and everyone can listen?</p>
        </Lesson>
        <Lesson title="Two strangers can agree on a secret in public" bench={<SharedSecret />}>
          <p>This works because some sums are easy forwards and hard backwards. Move the private numbers and check that both sides always match.</p>
          <p>With numbers this small, the listener could try every possibility. With numbers hundreds of digits long, no ordinary computer known can do it in useful time. Real systems use that idea, or a relative of it.</p>
        </Lesson>
        <Lesson title="A quantum computer could run the sum backwards" to="/epicentre" link="Break a tiny lock in the Epicentre">
          <p>A quantum method called Shor’s algorithm finds a hidden rhythm in those numbers, and the rhythm gives the secret away. It works on RSA and on elliptic curves, which protect much of the internet.</p>
          <p>It needs a far better machine than anyone has shown in public. Nobody knows when one will exist.</p>
        </Lesson>
        <Lesson title="The problem starts before the machine does" to="/simulator" link="Record and crack a chat in the Simulator">
          <p>Someone can record your scrambled traffic today, keep it, and unscramble it years later. If your data has to stay secret for a long time, the clock is already running.</p>
        </Lesson>
        <Lesson title="New locks hide the secret in noise" bench={<NoisyEquations />}>
          <p>Here is a secret, a = 2 and b = 3, and two clues about it. With exact clues, school algebra finds it. Now make the clues slightly wrong.</p>
          <p>With two unknowns you could still guess. With hundreds, nobody knows a fast way, even with a quantum computer. That is the idea behind ML-KEM, the new standard for sharing keys. It isn’t proven, but years of attempts have failed.</p>
        </Lesson>
        <Lesson title="Good maths, bad code" to="/museum" link="Trigger real kinds of bugs in the Museum">
          <p>New locks need new programs, and programs have bugs. One leaked its key through how long a division took. Another could never fail its own safety check. Both looked fine in everyday use.</p>
          <p>So who tests the tests? <Link to="/shaker">Shaker</Link> plants bugs on purpose, to see if anyone notices.</p>
        </Lesson>
        <Lesson title="Don’t bet everything on one lock" to="/bunker" link="Try three locks at once in Bunker">
          <p>Use an old method and a new one together, and an attacker has to break both. This is called hybrid protection. Bunker, our experimental file vault, goes further and combines three.</p>
        </Lesson>
      </ol>

      <Quiz />

      <section className="retell" aria-labelledby="retell-title">
        <h2 id="retell-title">Say it in thirty seconds</h2>
        <blockquote>
          A future quantum computer could break the way we agree on secret keys online. Someone can record traffic now and read it then. New methods exist, but new code has bugs. So we should switch early, combine old and new, and test the code as if someone will attack it.
        </blockquote>
        <p>Avoid “unbreakable” and “quantum-proof”. Nobody can promise either.</p>
      </section>
    </div>
  )
}
