import type { JobName, Jobs, Response } from './protocol.ts'

let worker: Worker | null = null
let nextId = 1
const pending = new Map<number, { resolve: (output: never) => void; reject: (error: Error) => void }>()

function start(): Worker {
  const w = new Worker(new URL('./bunker.worker.ts', import.meta.url), { type: 'module' })
  w.onmessage = ({ data }: MessageEvent<Response>) => {
    const job = pending.get(data.id)
    pending.delete(data.id)
    if (data.ok) job?.resolve(data.output as never)
    else job?.reject(new Error(data.message))
  }
  w.onerror = () => {
    for (const job of pending.values()) job.reject(new Error('The background worker stopped. Nothing was made. Try again.'))
    stop()
  }
  return w
}

/** Real cryptography runs here, apart from the worker that runs the toy engine. */
export function runJob<J extends JobName>(job: J, input: Jobs[J]['input']): Promise<Jobs[J]['output']> {
  return new Promise((resolve, reject) => {
    const id = nextId++
    pending.set(id, { resolve, reject })
    worker ??= start()
    worker.postMessage({ id, job, input })
  })
}

/** Ends the worker, and with it any secrets still in its memory. */
export function stop(): void {
  worker?.terminate()
  worker = null
  pending.clear()
}
