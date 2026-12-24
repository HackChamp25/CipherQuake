import { x25519 } from '@noble/curves/ed25519.js'
import { ml_kem1024 } from '@noble/post-quantum/ml-kem.js'
import { createHqc5Decapsulator, createHqc5Encapsulator, deriveHqc5KeyPair } from '@webpqc/hqc'
import { ALGORITHM_INFO, type AlgorithmId, type AlgorithmInfo } from './about.ts'
import { random } from './bytes.ts'

interface Operations {
  publicKey(seed: Uint8Array): Promise<Uint8Array>
  encapsulate(publicKey: Uint8Array): Promise<{ ciphertext: Uint8Array; secret: Uint8Array }>
  decapsulate(ciphertext: Uint8Array, seed: Uint8Array): Promise<Uint8Array>
}
export type Algorithm = AlgorithmInfo & Operations

const operations: Record<AlgorithmId, Operations> = {
  'ml-kem': {
    publicKey: async (seed) => ml_kem1024.keygen(seed).publicKey,
    encapsulate: async (publicKey) => {
      const { cipherText, sharedSecret } = ml_kem1024.encapsulate(publicKey)
      return { ciphertext: cipherText, secret: sharedSecret }
    },
    decapsulate: async (ciphertext, seed) => ml_kem1024.decapsulate(ciphertext, ml_kem1024.keygen(seed).secretKey),
  },
  hqc: {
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
  // The library throws when the shared secret would be all zeros.
  x25519: {
    publicKey: async (seed) => x25519.getPublicKey(seed),
    encapsulate: async (publicKey) => {
      const once = random(32)
      return { ciphertext: x25519.getPublicKey(once), secret: x25519.getSharedSecret(once, publicKey) }
    },
    decapsulate: async (ciphertext, seed) => x25519.getSharedSecret(seed, ciphertext),
  },
}

export const ALGORITHMS: readonly Algorithm[] = ALGORITHM_INFO.map((info) => ({ ...info, ...operations[info.id] }))

export const ALL = 7
/** At least two algorithms, so at least one is always post-quantum. */
export const isSuite = (suite: number): boolean => [7, 6, 5, 3].includes(suite)
export const inSuite = (suite: number): Algorithm[] => ALGORITHMS.filter((a) => suite & a.bit)
