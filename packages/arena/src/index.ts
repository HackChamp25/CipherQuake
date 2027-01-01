import { sha256 } from '@noble/hashes/sha2.js'
import { challenges } from './challenges.ts'
import { flagHashes } from './flags.ts'

export * from './types.ts'
export { challenges }

export const findChallenge = (id: string) => challenges.find((c) => c.id === id)

/** Only the hash ships with the site, so reading its code does not give the flag away. */
export function isFlag(id: string, guess: string): boolean {
  const hash = sha256(new TextEncoder().encode(guess.trim()))
  return Array.from(hash, (b) => b.toString(16).padStart(2, '0')).join('') === flagHashes[id]
}
