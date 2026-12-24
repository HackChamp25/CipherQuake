import { expect, it } from 'vitest'
import { RATE, Signal } from './signal.ts'

const peak = (s: Signal) => Math.max(...s.samples.map((x) => Math.abs(x.value)))

it('stays calm when nothing happens', () => {
  const s = new Signal()
  s.advance(1000)
  expect(peak(s)).toBeLessThan(0.06)
  expect(s.samples.every((x) => x.shake === 'calm')).toBe(true)
})

it('spikes on a quake, moves less on a tremor, and settles again', () => {
  const [quake, tremor] = [new Signal(), new Signal()]
  quake.shake('quake', 'Key recovered')
  tremor.shake('tremor')
  quake.advance(RATE * 8)
  tremor.advance(RATE * 8)
  expect(peak(quake)).toBeGreaterThan(0.7)
  expect(peak(tremor)).toBeLessThan(0.35)
  expect(Math.abs(quake.samples.at(-1)!.value)).toBeLessThan(0.06)
  expect(quake.marks[0]!.text).toBe('Key recovered')
})

it('forgets old paper', () => {
  const s = new Signal(100)
  s.shake('calm', 'old')
  s.advance(500)
  expect(s.samples).toHaveLength(100)
  expect(s.marks).toHaveLength(0)
})
