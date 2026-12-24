import type { DemoResult, DemoStep, TestOutcome, Variant } from '@cipherquake/bug-library'
import type { Attack, Line, Protection, Tape } from '../simulator/chat.ts'

export type Request =
  | { id: number; kind: 'demo'; bugId: string; variant: Variant; seed: string }
  | { id: number; kind: 'test'; bugId: string; testId: string }
  | { id: number; kind: 'record'; protection: Protection; lines: Line[]; seed: string }
  | { id: number; kind: 'attack'; tape: Tape }

export interface TestReport { onBroken: TestOutcome; onCorrect: TestOutcome }

export type Response =
  | { id: number; kind: 'step'; step: DemoStep }
  | { id: number; kind: 'demo-done'; result: DemoResult }
  | { id: number; kind: 'test-done'; report: TestReport }
  | { id: number; kind: 'record-done'; tape: Tape }
  | { id: number; kind: 'attack-done'; attack: Attack }
  | { id: number; kind: 'error'; message: string }
