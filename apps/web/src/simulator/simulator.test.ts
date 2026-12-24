import { solveDiscreteLog } from '@cipherquake/toy-engine'
import { describe, expect, it } from 'vitest'
import { attackTape, recordChat, type Line } from './chat.ts'
import { exposure } from './mosca.ts'

const lines: Line[] = [
  { from: 'Alice', text: 'Is the vault under the lighthouse?' },
  { from: 'Bob', text: 'Yes. Ünïcode survives too 🌊' },
  { from: 'Alice', text: 'x' },
]
const texts = lines.map((l) => l.text)
const seeds = Array.from({ length: 25 }, (_, i) => String(i))

describe('chat', () => {
  it.each(seeds)('curve only: breaking the curve reveals every message (%s)', (seed) => {
    expect(attackTape(recordChat('curve', lines, seed)).readings).toEqual(texts)
  })

  it.each(seeds)('hybrid: the curve still breaks, the messages stay sealed (%s)', (seed) => {
    const tape = recordChat('hybrid', lines, seed)
    const attack = attackTape(tape)
    expect(attack.discreteLog.secret).toBe(solveDiscreteLog(tape.alicePoint).secret)
    expect(attack.readings).toEqual([null, null, null])
  })

  it('same seed, same curve keys: the replay changes only the protection', () => {
    const [plain, hybrid] = [recordChat('curve', lines, 'a'), recordChat('hybrid', lines, 'a')]
    expect(hybrid.alicePoint).toEqual(plain.alicePoint)
    expect(hybrid.bobPoint).toEqual(plain.bobPoint)
    expect(plain.lattice).toBeNull()
  })

  it('repeated text does not produce repeated ciphertext', () => {
    const tape = recordChat('curve', [lines[0]!, lines[0]!], 'b')
    expect(tape.messages[0]!.sealed).not.toEqual(tape.messages[1]!.sealed)
  })
})

describe('Mosca’s inequality', () => {
  const now = 2026
  it('flags data that outlives the assumption', () => {
    expect(exposure({ now, qDay: 2040, secrecy: 10, migration: 7 })).toEqual({
      exposed: true, gap: 3, yearsToQDay: 14, firstRiskyYear: 2030, migrated: 2033, alreadyRisky: false, latestStart: 2023,
    })
  })
  it('is safe when there is time to spare, and exactly on the line', () => {
    expect(exposure({ now, qDay: 2040, secrecy: 5, migration: 5 })).toMatchObject({ exposed: false, gap: -4, latestStart: 2030 })
    expect(exposure({ now, qDay: 2040, secrecy: 9, migration: 5 })).toMatchObject({ exposed: false, gap: 0, latestStart: 2026 })
  })
  it('says when even an instant migration is too late', () => {
    expect(exposure({ now, qDay: 2030, secrecy: 25, migration: 0 })).toMatchObject({ exposed: true, alreadyRisky: true })
  })
})
