import { bugs } from '@cipherquake/bug-library'
import type { Mutation, ShakeConfig } from '../../src/types.ts'

/** The five Museum bugs, taken from the same definitions the exhibits use. */
const museum: Mutation[] = bugs.map((b) => ({
  id: b.id,
  title: b.title,
  description: `${b.mutation.description}.`,
  file: `src/${b.mutation.file}`,
  find: b.mutation.find,
  replace: b.mutation.replace,
  exhibit: b.id,
}))

const others: Mutation[] = [
  {
    id: 'guessable-rejection',
    title: 'Guessable rejection key',
    description: 'Derive the key for bad ciphertexts from zeros instead of the secret z.',
    file: 'src/toy-kem.ts',
    find: 'rejectionKey(sk.z, c)',
    replace: 'rejectionKey(new Uint8Array(32), c)',
    exhibit: 'tamper-check',
  },
  {
    id: 'no-abort',
    title: 'Never retry a leaky signature',
    description: 'Skip the check on low bits that makes the signer start again.',
    file: 'src/toy-sig.ts',
    find: '>= gamma2 - beta) continue',
    replace: '>= q) continue',
  },
  {
    id: 'stuck-reader',
    title: 'Seed reader never advances',
    description: 'Forget to count the bytes already read, so the loop never ends.',
    file: 'src/toy-kem.ts',
    find: 'filled += chunk.length',
    replace: 'filled += 0',
  },
  {
    id: 'rewritten-bound',
    title: 'Norm bound written another way',
    description: 'Replace “at least B” with “more than B minus 1”.',
    file: 'src/toy-sig.ts',
    find: '>= (1 << TOY_SIG.gamma1Exponent) - beta',
    replace: '> (1 << TOY_SIG.gamma1Exponent) - beta - 1',
    maybeEquivalent: 'Coefficients are whole numbers, so both versions accept exactly the same signatures.',
  },
]

const root = '{config}/../../../..'

export const toyConfig = (name: string, tests: { name: string; file: string }[]): ShakeConfig => ({
  name,
  target: '.',
  exclude: ['mutations.ts', 'everyday.config.ts', 'thorough.config.ts'],
  include: [
    { from: '../../../toy-engine/src', to: 'src' },
    { from: '../../../toy-engine/node_modules/@noble/hashes', to: 'node_modules/@noble/hashes' },
  ],
  build: { name: 'Type check', command: ['{node}', `${root}/node_modules/typescript/bin/tsc`, '-p', 'tsconfig.json'] },
  tests: tests.map((t) => ({ name: t.name, command: ['{node}', `tests/${t.file}`] })),
  timeoutSeconds: 20,
  mutations: [...museum, ...others],
  notes: ['The target is the toy engine. It is not real security.'],
})
