/// <reference lib="webworker" />
import { findBug, subjectFor } from '@cipherquake/bug-library'
import { shor } from '@cipherquake/quantum-lab'
import { attackTape, recordChat } from '../simulator/chat.ts'
import type { LabRun, Request, Response } from './protocol.ts'

declare const self: DedicatedWorkerGlobalScope
const send = (response: Response) => self.postMessage(response)

/** Uniform in [0, 1), fresh every time: each visit gets its own quantum luck. */
const chance = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32

function runShor(n: number, onTry: (count: number) => void): LabRun {
  const { attempts, ...run } = shor(n, chance, (_, count) => onTry(count))
  const { echo, spectrum } = attempts.at(-1)!
  const width = Math.max(1, spectrum.length / 512)
  return {
    ...run,
    attempts: attempts.map(({ base, heard, reading, period, outcome, factors }) => ({ base, heard, reading, period, outcome, factors })),
    echo: [...echo.subarray(0, 64)],
    spectrum: Array.from({ length: spectrum.length / width }, (_, i) => Math.max(...spectrum.subarray(i * width, (i + 1) * width))),
  }
}

self.onmessage = ({ data }: MessageEvent<Request>) => {
  const { id } = data
  try {
    if (data.kind === 'record') {
      send({ id, kind: 'record-done', tape: recordChat(data.protection, data.lines, data.seed) })
      return
    }
    if (data.kind === 'shor') {
      send({ id, kind: 'shor-done', run: runShor(data.n, (count) => send({ id, kind: 'shor-try', count })) })
      return
    }
    if (data.kind === 'attack') {
      send({ id, kind: 'attack-done', attack: attackTape(data.tape) })
      return
    }
    const bug = findBug(data.bugId)
    if (!bug) throw new Error(`No exhibit called ${data.bugId}`)
    if (data.kind === 'demo') {
      const result = bug.demo.run(subjectFor(bug, data.variant), data.seed, (step) => send({ id, kind: 'step', step }))
      send({ id, kind: 'demo-done', result })
    } else {
      const test = bug.tests.find((t) => t.id === data.testId)
      if (!test) throw new Error(`No test called ${data.testId}`)
      send({
        id,
        kind: 'test-done',
        report: { onBroken: test.run(subjectFor(bug, 'broken')), onCorrect: test.run(subjectFor(bug, 'correct')) },
      })
    }
  } catch (error) {
    send({ id, kind: 'error', message: error instanceof Error ? error.message : String(error) })
  }
}
