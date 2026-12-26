import { badDice } from './bugs/bad-dice.ts'
import { deadCheck } from './bugs/dead-check.ts'
import { dilithium2017 } from './bugs/dilithium-2017.ts'
import { kyberslash } from './bugs/kyberslash.ts'
import { tamperCheck } from './bugs/tamper-check.ts'
import { bigFile } from './bugs/big-file.ts'
import { lastBytes } from './bugs/last-bytes.ts'
import { oneCharacter } from './bugs/one-character.ts'
import { zeroLock } from './bugs/zero-lock.ts'
import type { BugEntry } from './types.ts'

export * from './types.ts'
export { correctSubject, subjectFor } from './lab.ts'

/** In visiting order. */
export const bugs: readonly BugEntry[] = [kyberslash, tamperCheck, dilithium2017, badDice, deadCheck, bigFile, lastBytes, zeroLock, oneCharacter]

export const findBug = (id: string): BugEntry | undefined => bugs.find((b) => b.id === id)
