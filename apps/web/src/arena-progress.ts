import { useSyncExternalStore } from 'react'

export interface ArenaEntry { solved: boolean; hints: number; gaveUp: boolean }
export type ArenaProgress = Readonly<Record<string, ArenaEntry>>

const KEY = 'cipherquake.arena.v1'
const fresh: ArenaEntry = { solved: false, hints: 0, gaveUp: false }

/** Accept only the shape we wrote. Anything else counts as no progress. */
export function parseArena(raw: string | null): ArenaProgress {
  if (!raw) return {}
  try {
    const data: unknown = JSON.parse(raw)
    if (typeof data !== 'object' || data === null || Array.isArray(data)) return {}
    return Object.fromEntries(
      Object.entries(data).flatMap(([id, v]: [string, unknown]) => {
        if (typeof v !== 'object' || v === null) return []
        const hints = 'hints' in v && typeof v.hints === 'number' ? Math.min(3, Math.max(0, Math.floor(v.hints) || 0)) : 0
        return [[id, { solved: 'solved' in v && v.solved === true, gaveUp: 'gaveUp' in v && v.gaveUp === true, hints }]]
      }),
    )
  } catch {
    return {}
  }
}

export function createArenaStore(storage: () => Storage) {
  let saved = true
  let progress: ArenaProgress
  try { progress = parseArena(storage().getItem(KEY)) } catch { progress = {}; saved = false }
  const listeners = new Set<() => void>()

  const set = (next: ArenaProgress) => {
    progress = next
    try {
      storage().setItem(KEY, JSON.stringify(next))
      saved = true
    } catch {
      saved = false // Private mode, blocked or full. Carry on in memory.
    }
    listeners.forEach((l) => l())
  }

  return {
    get: () => progress,
    isSaved: () => saved,
    record(id: string, change: Partial<ArenaEntry>) {
      set({ ...progress, [id]: { ...fresh, ...progress[id], ...change } })
    },
    clear: () => set({}),
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }
}

export const arenaStore = createArenaStore(() => window.localStorage)
export const useArena = (): ArenaProgress => useSyncExternalStore(arenaStore.subscribe, arenaStore.get)
export const useArenaSaved = (): boolean => useSyncExternalStore(arenaStore.subscribe, arenaStore.isSaved)
