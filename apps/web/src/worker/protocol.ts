import type { DemoResult, DemoStep, TestOutcome, Variant } from '@cipherquake/bug-library'

export type Request =
  | { id: number; kind: 'demo'; bugId: string; variant: Variant; seed: string }
  | { id: number; kind: 'test'; bugId: string; testId: string }

export interface TestReport { onBroken: TestOutcome; onCorrect: TestOutcome }

export type Response =
  | { id: number; kind: 'step'; step: DemoStep }
  | { id: number; kind: 'demo-done'; result: DemoResult }
  | { id: number; kind: 'test-done'; report: TestReport }
  | { id: number; kind: 'error'; message: string }
