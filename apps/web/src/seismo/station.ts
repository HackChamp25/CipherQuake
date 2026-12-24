import { useSyncExternalStore } from 'react'
import { RATE, Signal, type Shake } from './signal.ts'

/** The one recorder on the site. It survives page changes so the trace never breaks. */
export const signal = new Signal()
signal.advance(4096)

interface Status { shake: Shake; text: string }
let status: Status = { shake: 'calm', text: 'All quiet' }
const listeners = new Set<() => void>()
const redraws = new Set<() => void>()

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Move the needle because something happened. `label` is written on the paper. */
export function report(shake: Shake, text: string, label?: string): void {
  signal.shake(shake, label)
  // Without scrolling, lay down the whole event at once.
  if (prefersReducedMotion()) signal.advance(RATE * 4)
  status = { shake, text }
  listeners.forEach((l) => l())
  redraws.forEach((r) => r())
}

export function onRedraw(callback: () => void): () => void {
  redraws.add(callback)
  return () => redraws.delete(callback)
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
export const useStatus = (): Status => useSyncExternalStore(subscribe, () => status)
