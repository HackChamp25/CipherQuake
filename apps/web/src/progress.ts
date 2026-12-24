import { useSyncExternalStore } from 'react'

export interface ExhibitProgress { broke: boolean; caught: boolean }
export type Progress = Readonly<Record<string, ExhibitProgress>>

const KEY = 'cipherquake.progress.v1'

/** Accept only the shape we wrote. Anything else counts as no progress. */
export function parseProgress(raw: string | null): Progress {
  if (!raw) return {}
  try {
    const data: unknown = JSON.parse(raw)
    if (typeof data !== 'object' || data === null || Array.isArray(data)) return {}
    return Object.fromEntries(
      Object.entries(data).flatMap(([id, v]: [string, unknown]) =>
        typeof v === 'object' && v !== null
          ? [[id, { broke: 'broke' in v && v.broke === true, caught: 'caught' in v && v.caught === true }]]
          : []),
    )
  } catch {
    return {}
  }
}

export function createProgressStore(storage: () => Storage) {
  let saved = true
  let progress: Progress
  try { progress = parseProgress(storage().getItem(KEY)) } catch { progress = {}; saved = false }
  const listeners = new Set<() => void>()

  const set = (next: Progress) => {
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
    record(id: string, change: Partial<ExhibitProgress>) {
      set({ ...progress, [id]: { broke: false, caught: false, ...progress[id], ...change } })
    },
    clear: () => set({}),
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }
}

export const isComplete = (p: ExhibitProgress | undefined): boolean => Boolean(p?.broke && p.caught)

export const progressStore = createProgressStore(() => window.localStorage)
export const useProgress = (): Progress => useSyncExternalStore(progressStore.subscribe, progressStore.get)
export const useProgressSaved = (): boolean => useSyncExternalStore(progressStore.subscribe, progressStore.isSaved)
