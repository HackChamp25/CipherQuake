import { x25519 } from '@noble/curves/ed25519.js'
import { ml_kem1024 } from '@noble/post-quantum/ml-kem.js'
import { createHqc5Decapsulator, createHqc5Encapsulator, deriveHqc5KeyPair } from '@webpqc/hqc'
import { random } from './bytes.ts'

export type AlgorithmId = 'ml-kem' | 'hqc' | 'x25519'

export interface Algorithm {
  id: AlgorithmId
  name: string
  kind: string
  /** Its bit in the suite byte. */
  bit: 1 | 2 | 4
  seedSize: number
  publicKeySize: number
  ciphertextSize: number
  publicKey(seed: Uint8Array): Promise<Uint8Array>
  encapsulate(publicKey: Uint8Array): Promise<{ ciphertext: Uint8Array; secret: Uint8Array }>
  decapsulate(ciphertext: Uint8Array, seed: Uint8Array): Promise<Uint8Array>
}

/** In file order. A different HQC version must be added as a new entry with a new bit. */
export const ALGORITHMS: readonly Algorithm[] = [
  {
    id: 'ml-kem', name: 'ML-KEM-1024', kind: 'Lattice', bit: 1, seedSize: 64, publicKeySize: 1568, ciphertextSize: 1568,
    publicKey: async (seed) => ml_kem1024.keygen(seed).publicKey,
    encapsulate: async (publicKey) => {
      const { cipherText, sharedSecret } = ml_kem1024.encapsulate(publicKey)
      return { ciphertext: cipherText, secret: sharedSecret }
    },
    decapsulate: async (ciphertext, seed) => ml_kem1024.decapsulate(ciphertext, ml_kem1024.keygen(seed).secretKey),
  },
  {
    id: 'hqc', name: 'HQC-5', kind: 'Code-based', bit: 2, seedSize: 32, publicKeySize: 7237, ciphertextSize: 14421,
    publicKey: async (seed) => (await deriveHqc5KeyPair(seed))[0],
    encapsulate: async (publicKey) => {
      const [ciphertext, secret] = await (await createHqc5Encapsulator(publicKey)).encap()
      return { ciphertext, secret }
    },
    decapsulate: async (ciphertext, seed) => {
      const recipient = await createHqc5Decapsulator(seed)
      try { return await recipient.decap(ciphertext) } finally { recipient.destroy() }
    },
  },
  {
    id: 'x25519', name: 'X25519', kind: 'Elliptic curve', bit: 4, seedSize: 32, publicKeySize: 32, ciphertextSize: 32,
    publicKey: async (seed) => x25519.getPublicKey(seed),
    // The library throws when the shared secret would be all zeros.
    encapsulate: async (publicKey) => {
      const once = random(32)
      return { ciphertext: x25519.getPublicKey(once), secret: x25519.getSharedSecret(once, publicKey) }
    },
    decapsulate: async (ciphertext, seed) => x25519.getSharedSecret(seed, ciphertext),
  },
]

export const ALL = 7
/** At least two algorithms, so at least one is always post-quantum. */
export const isSuite = (suite: number): boolean => [7, 6, 5, 3].includes(suite)
export const inSuite = (suite: number): Algorithm[] => ALGORITHMS.filter((a) => suite & a.bit)
