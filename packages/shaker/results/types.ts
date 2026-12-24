import type { Outcome } from '../src/types.ts'

export type ToyResults = {
  id: string
  title: string
  description: string
  exhibit: string | null
  everyday: Outcome
  thorough: Outcome
}[]
