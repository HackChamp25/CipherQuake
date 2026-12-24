import type { DemoResult, DemoStep, Variant } from '@cipherquake/bug-library'
import type { Attack, Line, Protection, Tape } from '../simulator/chat.ts'
import type { LabRun, Request, Response, TestReport } from './protocol.ts'

type Handler = (response: Response) => void
type WithoutId<T> = T extends unknown ? Omit<T, 'id'> : never

let worker: Worker | null = null
let nextId = 1
const pending = new Map<number, Handler>()

function start(): Worker {
  const w = new Worker(new URL('./lab.worker.ts', import.meta.url), { type: 'module' })
  w.onmessage = ({ data }: MessageEvent<Response>) => pending.get(data.id)?.(data)
  w.onerror = () => {
    // The worker is unusable: fail everything that was waiting and start afresh next time.
    for (const [id, handler] of pending) handler({ id, kind: 'error', message: 'The background worker stopped.' })
    pending.clear()
    w.terminate()
    worker = null
  }
  return w
}

function request<T>(message: WithoutId<Request>, handle: (r: Response, resolve: (value: T) => void) => void): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const id = nextId++
    const finish = (value: T) => { pending.delete(id); resolve(value) }
    pending.set(id, (r) => {
      if (r.kind === 'error') { pending.delete(id); reject(new Error(r.message)) } else handle(r, finish)
    })
    worker ??= start()
    worker.postMessage({ ...message, id })
  })
}

export function runDemo(bugId: string, variant: Variant, seed: string): Promise<{ steps: DemoStep[]; result: DemoResult }> {
  const steps: DemoStep[] = []
  return request({ kind: 'demo', bugId, variant, seed }, (r, resolve) => {
    if (r.kind === 'step') steps.push(r.step)
    if (r.kind === 'demo-done') resolve({ steps, result: r.result })
  })
}

export function runTest(bugId: string, testId: string): Promise<TestReport> {
  return request({ kind: 'test', bugId, testId }, (r, resolve) => {
    if (r.kind === 'test-done') resolve(r.report)
  })
}

export function record(protection: Protection, lines: Line[], seed: string): Promise<Tape> {
  return request({ kind: 'record', protection, lines, seed }, (r, resolve) => {
    if (r.kind === 'record-done') resolve(r.tape)
  })
}

export function factor(n: number, onTry: (count: number) => void): Promise<LabRun> {
  return request({ kind: 'shor', n }, (r, resolve) => {
    if (r.kind === 'shor-try') onTry(r.count)
    if (r.kind === 'shor-done') resolve(r.run)
  })
}

/** Eve gets the tape and nothing else. */
export function attack(tape: Tape): Promise<Attack> {
  return request({ kind: 'attack', tape }, (r, resolve) => {
    if (r.kind === 'attack-done') resolve(r.attack)
  })
}
