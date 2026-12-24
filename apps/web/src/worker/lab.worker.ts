/// <reference lib="webworker" />
import { findBug, subjectFor } from '@cipherquake/bug-library'
import type { Request, Response } from './protocol.ts'

declare const self: DedicatedWorkerGlobalScope
const send = (response: Response) => self.postMessage(response)

self.onmessage = ({ data }: MessageEvent<Request>) => {
  const { id } = data
  try {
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
