/** One planted bug: replace `find` with `replace` in one file. `find` must occur exactly once. */
export interface Mutation {
  id: string
  title: string
  description: string
  /** Path inside the target, with forward slashes. */
  file: string
  find: string
  replace: string
  /** Museum exhibit that explains this kind of bug. */
  exhibit?: string
  /** Why this change may not alter behaviour at all. If it survives, it is not held against the tests. */
  maybeEquivalent?: string
}

/**
 * A program and its arguments. No shell is involved.
 * `{node}` is the Node binary running Shaker and `{config}` is the config file's folder.
 */
export interface Command {
  name: string
  command: string[]
  env?: Record<string, string>
}

export interface ShakeConfig {
  name: string
  /** Folder to copy, relative to the config file. `--target` overrides it. */
  target?: string
  /** Extra folders to place inside the copy, for example a dependency. */
  include?: { from: string; to: string }[]
  /** Paths inside the target to leave out of the copy. */
  exclude?: string[]
  /** Must succeed before the tests run. Without it, broken syntax would look like a caught bug. */
  build?: Command
  /** Run in order. The first failure kills the mutant. */
  tests: Command[]
  /** Limit for each command, in seconds. */
  timeoutSeconds?: number
  mutations: Mutation[]
  /** Shown in reports: what was left out, and other caveats. */
  notes?: string[]
}

export type Outcome = 'killed' | 'survived' | 'timed-out' | 'build-failed' | 'possibly-equivalent'

export interface Result {
  mutation: Mutation
  outcome: Outcome
  /** The command that decided it: the failing test, the failed build or the one that hung. */
  decidedBy: string | null
  seconds: number
  /** Last lines printed by that command. */
  output: string
}

export interface Report {
  format: 'cipherquake-shake/1'
  name: string
  startedAt: string
  seconds: number
  hadBuildStep: boolean
  tests: string[]
  notes: string[]
  /** Killed and survived mutants only. Null if there were none. */
  score: { killed: number; decided: number } | null
  counts: Record<Outcome, number>
  results: Result[]
}

/** Something is wrong with the setup, so no result can be trusted. */
export class ShakeError extends Error {}
