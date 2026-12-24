import { readdirSync } from 'node:fs'
import { expect, it } from 'vitest'
import { bugs, correctSubject, subjectFor } from '../src/index.ts'

it('every exhibit has an acceptance suite', () => {
  const files = readdirSync(new URL('.', import.meta.url))
  for (const bug of bugs) expect(files).toContain(`${bug.id}.test.ts`)
})

it('no bug leaves the correct engine changed', () => {
  for (const bug of bugs) {
    expect(subjectFor(bug, 'broken')).not.toEqual(correctSubject)
    expect(subjectFor(bug, 'correct')).toBe(correctSubject)
  }
})
