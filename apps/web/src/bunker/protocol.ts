import type { AlgorithmId, StoredFile } from '@cipherquake/bunker'

export interface MadeKeys { address: Uint8Array; keyFile: Uint8Array; keyId: Uint8Array }
export interface Opened { files: StoredFile[]; algorithms: AlgorithmId[]; keyId: Uint8Array }

/** Each job: what it needs, and what it returns. */
export interface Jobs {
  make: { input: { passphrase: string }; output: MadeKeys }
  fingerprint: { input: { address: Blob }; output: Uint8Array }
  seal: { input: { address: Blob; files: File[] }; output: Uint8Array }
  open: { input: { vault: Blob; keyFile: Blob; passphrase: string }; output: Opened }
  drop: { input: { vault: Blob; keyFile: Blob; passphrase: string; algorithm: AlgorithmId }; output: Uint8Array }
}
export type JobName = keyof Jobs
export type Request = { [J in JobName]: { id: number; job: J; input: Jobs[J]['input'] } }[JobName]
export type Response = { id: number; ok: true; output: Jobs[JobName]['output'] } | { id: number; ok: false; message: string }
