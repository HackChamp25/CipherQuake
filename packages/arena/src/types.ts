export const levels = ['Beginner', 'Intermediate', 'Advanced', 'Expert', 'God'] as const
export type Level = (typeof levels)[number]

export interface Challenge {
  id: string
  title: string
  /** Classical locks, or the quantum era: post-quantum schemes and quantum algorithms. */
  era: 'classical' | 'quantum'
  level: Level
  /** The kind of cryptography being broken. */
  topic: string
  /** One line for the list. */
  tagline: string
  /** The situation, then what the player has to recover. */
  brief: string
  goal: string
  /** From a nudge to nearly the answer. */
  hints: readonly [string, string, string]
  /** Shown after solving, or after giving up. */
  attack: string
  defence: string
  /** A page on this site that covers the same idea. */
  /** An experiment on the Workbench that teaches the key idea. */
  bench?: 'clock' | 'rsa' | 'lattice' | 'noise' | 'fractions' | 'timing'
  /** Needed whenever the text names a person, a paper or a date. */
  sources?: { id: string; title: string; url: string }[]
  see?: { path: string; label: string }
}
