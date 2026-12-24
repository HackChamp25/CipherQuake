import { findBug } from '@cipherquake/bug-library'
import type { Outcome, Report, Result } from './types.ts'

/** Most useful first: what the tests missed, then what is unclear, then what they caught. */
export const OUTCOMES: { outcome: Outcome; mark: string; label: string; meaning: string }[] = [
  { outcome: 'survived', mark: '✗', label: 'Survived', meaning: 'Every test passed with the bug in place. The tests have a gap here.' },
  { outcome: 'timed-out', mark: '…', label: 'Timed out', meaning: 'A command ran past the limit. This may be the bug or a slow machine, so it is not counted either way.' },
  { outcome: 'build-failed', mark: '!', label: 'Build failed', meaning: 'The mutant did not build, so the tests never ran. Not counted as caught.' },
  { outcome: 'possibly-equivalent', mark: '=', label: 'Possibly equivalent', meaning: 'Survived, but the change may not alter behaviour at all. Not counted either way.' },
  { outcome: 'killed', mark: '✓', label: 'Killed', meaning: 'At least one test failed. The bug was caught.' },
]

export const SURVIVOR_NOTE = 'A survivor is a gap in the tests, not a flaw in the code being tested.'
export const NO_BUILD_NOTE = 'No build step was configured. A mutant that does not even compile would be counted as killed.'

const scoreText = (r: Report) => (r.score ? `${r.score.killed} of ${r.score.decided} planted bugs caught` : 'No mutant gave a clear result')
const exhibitOf = (r: Result) => (r.mutation.exhibit ? findBug(r.mutation.exhibit) : undefined)

export function terminalSummary(report: Report): string {
  const lines = ['', report.name, `${scoreText(report)}. Took ${report.seconds.toFixed(0)} s.`, '']
  for (const { outcome, mark, label } of OUTCOMES) {
    const group = report.results.filter((r) => r.outcome === outcome)
    if (group.length === 0) continue
    lines.push(`${label}: ${group.length}`)
    for (const r of group) {
      lines.push(`  ${mark} ${r.mutation.title} (${r.mutation.id})${r.decidedBy ? `, by ${r.decidedBy}` : ''}`)
      const exhibit = exhibitOf(r)
      if (outcome === 'survived') {
        lines.push(`      ${r.mutation.description}`)
        if (exhibit) lines.push(`      Museum exhibit: ${exhibit.title}`)
      }
      if (outcome === 'possibly-equivalent') lines.push(`      ${r.mutation.maybeEquivalent}`)
    }
    lines.push('')
  }
  if (report.counts.survived > 0) lines.push(SURVIVOR_NOTE)
  if (!report.hadBuildStep) lines.push(NO_BUILD_NOTE)
  for (const note of report.notes) lines.push(`Note: ${note}`)
  return `${lines.join('\n').trimEnd()}\n`
}

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c)

/** A single self-contained file: no scripts, no external requests. */
export function htmlReport(report: Report, museum: string): string {
  const card = (r: Result) => {
    const exhibit = exhibitOf(r)
    const m = r.mutation
    return `<li>
<h3>${escape(m.title)}</h3>
<p>${escape(m.description)}</p>
${r.outcome === 'possibly-equivalent' ? `<p><strong>Why it may be equivalent:</strong> ${escape(m.maybeEquivalent ?? '')}</p>` : ''}
${r.decidedBy ? `<p>${r.outcome === 'killed' ? 'Caught by' : 'Stopped at'} <strong>${escape(r.decidedBy)}</strong></p>` : ''}
${exhibit ? `<p>${r.outcome === 'survived' ? 'See what this kind of bug can do' : 'Related exhibit'}: <a href="${escape(`${museum.replace(/\/+$/, '')}/${exhibit.id}`)}">${escape(exhibit.title)}</a></p>` : ''}
<details><summary>The change, in ${escape(m.file)}</summary><p>Before</p><pre>${escape(m.find)}</pre><p>After</p><pre>${escape(m.replace)}</pre></details>
${r.output ? `<details><summary>Last output</summary><pre>${escape(r.output)}</pre></details>` : ''}
</li>`
  }
  const sections = OUTCOMES.map(({ outcome, mark, label, meaning }) => {
    const group = report.results.filter((r) => r.outcome === outcome)
    return group.length === 0 ? '' : `<section class="${outcome}"><h2><span aria-hidden="true">${mark}</span> ${label}: ${group.length}</h2><p>${meaning}</p><ul>${group.map(card).join('')}</ul></section>`
  }).join('\n')
  const notes = [SURVIVOR_NOTE, ...(report.hadBuildStep ? [] : [NO_BUILD_NOTE]), ...report.notes]

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Kill board: ${escape(report.name)}</title>
<style>
:root { color-scheme: dark; }
* { box-sizing: border-box; margin: 0; }
body { background: #0e2a30; color: #e6f0ea; font: 1rem/1.6 system-ui, sans-serif; padding: clamp(1rem, 5vw, 4rem); }
main { max-width: 62rem; margin: auto; display: grid; grid-template-columns: minmax(0, 1fr); gap: 2.5rem; }
h1, h2 { line-height: 1.15; } h1 { font-size: clamp(1.8rem, 5vw, 3rem); }
.score { font-size: 1.4rem; font-weight: 700; color: #f4b740; }
section > p { color: #a9c6c4; }
ul { list-style: none; padding: 0; } section ul { margin-top: 1rem; }
section li { padding: 1.1rem 0; border-top: 1px solid #47757b; display: grid; grid-template-columns: minmax(0, 1fr); gap: .4rem; }
.survived li { background: #dce9df; color: #14243f; border: 0; border-left: 8px solid #a8201a; padding: 1.1rem 1.3rem; margin-bottom: .8rem; }
.survived li a { color: #14243f; }
a { color: #f4b740; } summary { cursor: pointer; } details p { margin-top: .5rem; font-weight: 700; }
pre { white-space: pre-wrap; overflow-wrap: anywhere; font: .85rem/1.5 ui-monospace, Consolas, monospace; padding: .7rem; border: 1px solid currentColor; margin-top: .3rem; max-height: 24rem; overflow: auto; }
.notes li { padding: .25rem 0; }
</style>
</head>
<body><main>
<header>
<h1>Kill board: ${escape(report.name)}</h1>
<p class="score">${scoreText(report)}</p>
<p>${escape(report.startedAt.slice(0, 16).replace('T', ' '))} UTC, ${report.seconds.toFixed(0)} seconds. Tests: ${escape(report.tests.join(', '))}.</p>
</header>
${sections}
<section class="notes"><h2>Read this carefully</h2><ul>${notes.map((n) => `<li>${escape(n)}</li>`).join('')}</ul></section>
<footer><p>Made by CipherQuake Shaker. The bug classes come from earlier work, including KyberSlash and Crucible by Symbolic Software.</p></footer>
</main></body>
</html>
`
}
