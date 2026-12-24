/** Facts and helpers that need no cryptography library, so a page can load them cheaply. */
export type AlgorithmId = 'ml-kem' | 'hqc' | 'x25519'

export interface AlgorithmInfo {
  id: AlgorithmId
  name: string
  kind: string
  /** Its bit in the suite byte. */
  bit: 1 | 2 | 4
  seedSize: number
  publicKeySize: number
  ciphertextSize: number
}

/** In file order. A different HQC version must be added as a new entry with a new bit. */
export const ALGORITHM_INFO: readonly AlgorithmInfo[] = [
  { id: 'ml-kem', name: 'ML-KEM-1024', kind: 'Lattice', bit: 1, seedSize: 64, publicKeySize: 1568, ciphertextSize: 1568 },
  { id: 'hqc', name: 'HQC-5', kind: 'Code-based', bit: 2, seedSize: 32, publicKeySize: 7237, ciphertextSize: 14421 },
  { id: 'x25519', name: 'X25519', kind: 'Elliptic curve', bit: 4, seedSize: 32, publicKeySize: 32, ciphertextSize: 32 },
]

export const MIN_PASSPHRASE = 12

/** 125 random bits, without look-alike letters. */
export function suggestPassphrase(): string {
  const letters = 'abcdefghjkmnpqrstvwxyz0123456789'
  const picked = Array.from(crypto.getRandomValues(new Uint8Array(25)), (b) => letters[b & 31])
  return [0, 5, 10, 15, 20].map((i) => picked.slice(i, i + 5).join('')).join('-')
}
