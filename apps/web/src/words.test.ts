import { expect, it } from 'vitest'
import { pages } from './routes.ts'
import { wordGroups } from './words.ts'

const words = wordGroups.flatMap((g) => g.words)

it('lists each word once and links only to pages that exist', () => {
  expect(new Set(words.map((w) => w.term.toLowerCase())).size).toBe(words.length)
  const paths = pages.map((p) => p.path)
  for (const w of words) if (w.see) expect(paths, w.term).toContain(w.see)
})
