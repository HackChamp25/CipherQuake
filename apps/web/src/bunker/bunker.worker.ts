/// <reference lib="webworker" />
import { BunkerError, drop, inspect, makeKeys, MAX_BYTES, open, readAddress, seal, unlock } from '@cipherquake/bunker'
import type { Jobs, Request, Response } from './protocol.ts'

declare const self: DedicatedWorkerGlobalScope

/** No Bunker file is larger than its contents plus a small header. */
async function read(file: Blob, limit = MAX_BYTES + 65536): Promise<Uint8Array> {
  if (file.size > limit) throw new BunkerError('not-this-file', 'That file is too large to be the right one.')
  return new Uint8Array(await file.arrayBuffer())
}
const SMALL = 65536

async function run(request: Request): Promise<Jobs[Request['job']]['output']> {
  switch (request.job) {
    case 'make': return makeKeys(request.input.passphrase)
    case 'fingerprint': return readAddress(await read(request.input.address, SMALL)).keyId
    case 'seal': {
      const { address, files } = request.input
      if (files.reduce((n, f) => n + f.size, 0) > MAX_BYTES) throw new BunkerError('bad-files', 'A vault holds at most 256 MiB.')
      const contents = []
      for (const f of files) contents.push({ name: f.name, bytes: await read(f) })
      return seal(readAddress(await read(address, SMALL)), contents)
    }
    case 'open': {
      const vault = await read(request.input.vault)
      const info = inspect(vault)
      const files = await open(vault, await unlock(await read(request.input.keyFile, SMALL), request.input.passphrase))
      return { files, algorithms: info.algorithms, keyId: info.keyId }
    }
    case 'drop': {
      const { vault, keyFile, passphrase, algorithm } = request.input
      return drop(await read(vault), await unlock(await read(keyFile, SMALL), passphrase), algorithm)
    }
  }
}

self.onmessage = async ({ data }: MessageEvent<Request>) => {
  let response: Response
  try {
    response = { id: data.id, ok: true, output: await run(data) }
  } catch (error) {
    response = {
      id: data.id,
      ok: false,
      message: error instanceof BunkerError ? error.message : 'A file could not be read, or this device ran out of memory. Nothing was made.',
    }
  }
  self.postMessage(response)
}
