import type { HintParts, HybridParts, KemParts, SigParts, ToolParts } from '@cipherquake/toy-engine'

export type Variant = 'correct' | 'broken'

/** The replaceable pieces of the toy engine. A bug swaps exactly one of them. */
export interface Subject {
  kem: KemParts
  sig: SigParts
  hybrid: HybridParts
  tool: ToolParts
  hint: HintParts
}

export interface Source {
  id: string
  title: string
  url: string
}

/** Every paragraph of history names the sources that back it. */
export interface Paragraph {
  text: string
  sources: string[]
}

export interface CodeListing {
  code: string
  /** 1-based line numbers that matter. */
  highlight: number[]
}

/**
 * The bug as a one-place source edit to the toy engine. The Museum runs `apply`,
 * the Shaker will run the text edit, and a unit test proves they behave alike.
 */
export interface ToyMutation {
  description: string
  file: string
  find: string
  replace: string
  apply(correct: Subject): Subject
}

export interface TestOutcome {
  passed: boolean
  detail: string
}

export interface BugTest {
  id: string
  name: string
  description: string
  /** Does this test fail on the broken code? Proven by the unit tests, not just claimed. */
  detects: boolean
  why: string
  run(subject: Subject): TestOutcome
}

export type Tremor = 'calm' | 'tremor' | 'quake'

export interface Cell {
  value: string
  state: 'unknown' | 'right' | 'wrong'
}

export interface DemoStep {
  title: string
  detail: string
  tremor: Tremor
  /** The attacker's current picture of the secret, marked against the real one. */
  secret?: Cell[]
}

export interface DemoResult {
  attackSucceeded: boolean
  headline: string
  detail: string
  facts: { label: string; value: string }[]
}

export interface Demo {
  /** What the visitor is about to do, in one or two sentences. */
  setup: string
  runLabel: string
  /** Optional honesty note shown next to the controls. */
  caveat?: string
  run(subject: Subject, seed: string, emit: (step: DemoStep) => void): DemoResult
}

export interface BugEntry {
  id: string
  title: string
  tagline: string
  year: number
  when: string
  affected: string[]
  severity: { level: 'High' | 'Moderate'; basis: string }
  summary: string
  technical: string
  story: Paragraph[]
  code: { language: string; correct: CodeListing; broken: CodeListing; simple: string; technical: string }
  mutation: ToyMutation
  demo: Demo
  tests: BugTest[]
  fix: Paragraph
  takeaway: string
  sources: Source[]
}
