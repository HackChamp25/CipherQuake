import { type ByteSource, xof } from './rng.ts'
import { createToySig, type SigPublicKey, type SigSecretKey, type Signature } from './toy-sig.ts'

/**
 * TOY-TOOL: a pretend command-line tool that signs files with TOY-SIG. NOT REAL SECURITY.
 *
 * It loads the whole file into a buffer first. The buffer has a limit, and what
 * happens beyond it is the exhibit.
 */
export const TOY_TOOL = { name: 'TOY-TOOL', bufferBytes: 16 * 1024 } as const

export interface ToolParts {
  /** Load a file for signing or checking, or refuse if it does not fit. */
  loadFile(file: Uint8Array): Uint8Array
}

export function loadFile(file: Uint8Array): Uint8Array {
  if (file.length > TOY_TOOL.bufferBytes) throw new Error('File is too large to sign in one go')
  return file
}

export const correctToolParts: ToolParts = { loadFile }

const fingerprint = (bytes: Uint8Array): string => Array.from(xof(32, 'tool-file', bytes), (b) => b.toString(16).padStart(2, '0')).join('')

export function createToyTool(parts: ToolParts = correctToolParts) {
  const sig = createToySig()
  return {
    signFile: (sk: SigSecretKey, file: Uint8Array, rng: ByteSource): Signature => sig.sign(sk, fingerprint(parts.loadFile(file)), rng),
    verifyFile: (pk: SigPublicKey, file: Uint8Array, signature: Signature): boolean =>
      sig.verify(pk, fingerprint(parts.loadFile(file)), signature),
  }
}

/** A different program that reads every byte, however long the file is. */
export const verifyWholeFile = (pk: SigPublicKey, file: Uint8Array, signature: Signature): boolean =>
  createToySig().verify(pk, fingerprint(file), signature)
