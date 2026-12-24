import type { StoredFile } from '../src/index.ts'

/** Published on purpose: these keys protect nothing but test data. */
export const EXAMPLE_PASSPHRASE = 'example passphrase, not a secret'
export const EXAMPLE_FILES: StoredFile[] = [
  { name: 'reading.txt', bytes: new TextEncoder().encode('Magnitude 4.2, depth 11 km.\n') },
  { name: 'séisme 地震.bin', bytes: Uint8Array.from({ length: 300 }, (_, i) => i % 256) },
  { name: 'empty', bytes: new Uint8Array() },
]
