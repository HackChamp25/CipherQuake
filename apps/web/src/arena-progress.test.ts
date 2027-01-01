import { expect, it, vi } from 'vitest'

vi.stubGlobal('window', { get localStorage(): Storage { throw new Error('blocked') } })
const { arenaStore, parseArena } = await import('./arena-progress.ts')

it('reads back what it wrote', () => {
  const entry = { solved: true, hints: 2, gaveUp: false }
  expect(parseArena(JSON.stringify({ clockwork: entry }))).toEqual({ clockwork: entry })
})

it('keeps hints and solves together, in memory when storage is blocked', () => {
  arenaStore.record('clockwork', { hints: 1 })
  arenaStore.record('clockwork', { solved: true })
  expect(arenaStore.get()['clockwork']).toEqual({ solved: true, hints: 1, gaveUp: false })
  expect(arenaStore.isSaved()).toBe(false)
  arenaStore.clear()
  expect(arenaStore.get()).toEqual({})
})

it.each(['', 'not json', '[]', 'null', '{"a":1}', '{"a":null}'])('ignores damaged data: %s', (raw) => {
  expect(parseArena(raw)).toEqual({})
})

it('limits a damaged hint count', () => {
  expect(parseArena('{"a":{"hints":99}}')['a']?.hints).toBe(3)
  expect(parseArena('{"a":{"hints":"x"}}')['a']?.hints).toBe(0)
})
