import type { DemoResult, DemoStep, TestOutcome, Variant } from '@cipherquake/bug-library'
import type { Attempt } from '@cipherquake/quantum-lab'
import type { Attack, Line, Protection, Tape } from '../simulator/chat.ts'

export type Request =
  | { id: number; kind: 'demo'; bugId: string; variant: Variant; seed: string }
  | { id: number; kind: 'test'; bugId: string; testId: string }
  | { id: number; kind: 'record'; protection: Protection; lines: Line[]; seed: string }
  | { id: number; kind: 'attack'; tape: Tape }
  | { id: number; kind: 'shor'; n: number }

export interface TestReport { onBroken: TestOutcome; onCorrect: TestOutcome }

/** One quantum run, with its two charts already thinned for drawing. */
export type LabAttempt = Omit<Attempt, 'echo' | 'spectrum'>
export interface LabRun {
  n: number
  inputQubits: number
  workQubits: number
  attempts: LabAttempt[]
  factors: [number, number]
  /** Odds of the first inputs, from the attempt that worked. */
  echo: number[]
  /** The whole range in equal bins. Each holds the highest odds inside it. */
  spectrum: number[]
}

export type Response =
  | { id: number; kind: 'step'; step: DemoStep }
  | { id: number; kind: 'demo-done'; result: DemoResult }
  | { id: number; kind: 'test-done'; report: TestReport }
  | { id: number; kind: 'record-done'; tape: Tape }
  | { id: number; kind: 'attack-done'; attack: Attack }
  | { id: number; kind: 'shor-try'; count: number }
  | { id: number; kind: 'shor-done'; run: LabRun }
  | { id: number; kind: 'error'; message: string }
