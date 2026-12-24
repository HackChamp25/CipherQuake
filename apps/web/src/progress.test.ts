import { expect, it, vi } from 'vitest'

vi.stubGlobal('window', { get localStorage(): Storage { throw new Error('blocked') } })
const { createProgressStore, isComplete, parseProgress, progressStore } = await import('./progress.ts')

function memoryStorage(): Storage {
  const data = new Map<string, string>()
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => { data.set(k, v) },
    removeItem: (k) => { data.delete(k) },
    clear: () => { data.clear() },
    key: () => null,
    length: 0,
  }
}

it('remembers progress across visits', () => {
  const storage = memoryStorage()
  const first = createProgressStore(() => storage)
  first.record('kyberslash', { broke: true })
  expect(isComplete(first.get()['kyberslash'])).toBe(false)
  first.record('kyberslash', { caught: true })
  expect(isComplete(createProgressStore(() => storage).get()['kyberslash'])).toBe(true)
  first.clear()
  expect(createProgressStore(() => storage).get()).toEqual({})
})

it('keeps working in memory when storage is blocked', () => {
  progressStore.record('bad-dice', { broke: true, caught: true })
  expect(isComplete(progressStore.get()['bad-dice'])).toBe(true)
  expect(progressStore.isSaved()).toBe(false)
})

it.each(['', 'not json', '[]', 'null', '{"a":1}', '{"a":null}'])('ignores damaged data: %s', (raw) => {
  expect(parseProgress(raw)).toEqual({})
})
