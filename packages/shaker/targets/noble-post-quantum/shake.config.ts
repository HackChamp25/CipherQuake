import type { Command, Mutation, ShakeConfig } from '../../src/types.ts'

/**
 * Adapter for ML-KEM in @noble/post-quantum (MIT), tested at version 0.8.1,
 * commit 1b7216d. See README.md in this folder. The library is not included.
 *
 * These edits plant bugs in a private copy to measure the test suite. They do
 * not describe flaws in the library.
 */
const file = 'src/ml-kem.ts'

const mutations: Mutation[] = [
  {
    id: 'division-on-secret',
    title: 'Division on a secret value',
    description: 'Round one message bit in eight with a division, as in KyberSlash. Every answer stays correct.',
    file,
    find: 'const t0 = (((p[j] - 833) ^ (p[j] - 2497)) >>> 31)',
    replace: 'const t0 = Math.floor((2 * p[j] + 1664) / Q) & 1',
    exhibit: 'kyberslash',
  },
  {
    id: 'early-exit-compare',
    title: 'Ciphertext comparison stops early',
    description: 'Leave the comparison loop at the first difference, so its duration depends on secret data. Every answer stays correct.',
    file,
    find: 'for (let i = 0; i < cipherText.length; i++) diff |= cipherText[i] ^ cipherText2[i];',
    replace: 'for (let i = 0; i < cipherText.length && diff === 0; i++) diff |= cipherText[i] ^ cipherText2[i];',
    exhibit: 'kyberslash',
  },
  {
    id: 'accept-tampered',
    title: 'Accept tampered ciphertexts',
    description: 'Always select the honest key, whatever the comparison found.',
    file,
    find: 'const mask = ((diff - 1) >> 31) & 0xff;',
    replace: 'const mask = ((diff - 1) >> 31) | 0xff;',
    exhibit: 'tamper-check',
  },
  {
    id: 'compare-prefix',
    title: 'Compare only part of the ciphertext',
    description: 'Ignore the last 32 bytes when checking for tampering.',
    file,
    find: 'for (let i = 0; i < cipherText.length; i++) diff |=',
    replace: 'for (let i = 0; i < cipherText.length - 32; i++) diff |=',
    exhibit: 'tamper-check',
  },
  {
    id: 'guessable-rejection',
    title: 'Guessable rejection key',
    description: 'Leave the implicit-rejection key as zeros instead of deriving it from z.',
    file,
    find: 'hashJ(sponge, z, cipherText, Kbar);',
    replace: 'hashJ(sponge, z, cipherText, new Uint8Array(32));',
    exhibit: 'tamper-check',
  },
  {
    id: 'weak-keygen-randomness',
    title: 'Key generation with two random bytes',
    description: 'Blank all but the first two bytes of a self-generated key seed.',
    file,
    find: 'const s = ownSeed ? randomBytes(seedLen) : seed;',
    replace: 'const s = ownSeed ? randomBytes(seedLen).fill(0, 2) : seed;',
    exhibit: 'bad-dice',
  },
  {
    id: 'weak-encaps-randomness',
    title: 'Encapsulation with two random bytes',
    description: 'Blank all but the first two bytes of the self-generated message in encapsulate().',
    file,
    find: 'const m = ownMsg ? randomBytes(msgLen) : msg;\n      const sponge = newSponge();\n      const kr = new Uint8Array(64);\n      const pkHash',
    replace: 'const m = ownMsg ? randomBytes(msgLen).fill(0, 2) : msg;\n      const sponge = newSponge();\n      const kr = new Uint8Array(64);\n      const pkHash',
    exhibit: 'bad-dice',
  },
  {
    id: 'weak-prepared-randomness',
    title: 'Prepared-key encapsulation with two random bytes',
    description: 'The same, in the separate code path for prepared keys.',
    file,
    find: 'const m = ownMsg ? randomBytes(msgLen) : msg;\n          const sponge',
    replace: 'const m = ownMsg ? randomBytes(msgLen).fill(0, 2) : msg;\n          const sponge',
    exhibit: 'bad-dice',
  },
  {
    id: 'reused-noise',
    title: 'Reuse noise between u and r',
    description: 'Drop the counter offset, so the error for u repeats values already used for r.',
    file,
    find: 'sampleCBD2(sponge, tplSeed, polyE, 0, K + i);',
    replace: 'sampleCBD2(sponge, tplSeed, polyE, 0, i);',
    exhibit: 'dilithium-2017',
  },
  {
    id: 'dead-modulus-check',
    title: 'Public key range check that never fires',
    description: 'Compare coefficients with 4,096, which a 12-bit number can never reach.',
    file,
    find: 'if (t0 >= Q || t1 >= Q) throw',
    replace: 'if (t0 >= 4096 || t1 >= 4096) throw',
    exhibit: 'dead-check',
  },
  {
    id: 'modulus-off-by-one',
    title: 'Public key range check off by one',
    description: 'Allow a coefficient equal to q.',
    file,
    find: 'if (t0 >= Q || t1 >= Q) throw',
    replace: 'if (t0 > Q || t1 > Q) throw',
    exhibit: 'dead-check',
  },
  {
    id: 'dead-key-hash-check',
    title: 'Secret key hash check that never fires',
    description: 'Compare the lengths of the two hashes, which always match, instead of their contents.',
    file,
    find: 'if (!equalBytes(ekHash, storedHash))',
    replace: 'if (ekHash.length !== storedHash.length)',
    exhibit: 'dead-check',
  },
  {
    id: 'unbound-prepared-key',
    title: 'Prepared key accepts another key’s hash',
    description: 'Compare only the length of the stored hash in the check that ties a secret key to the prepared public key.',
    file,
    find: 'if (!equalBytes(ekEmbedded, ek) || !equalBytes(storedHash, publicKeyHash))',
    replace: 'if (!equalBytes(ekEmbedded, ek) || storedHash.length !== publicKeyHash.length)',
    exhibit: 'dead-check',
  },
  {
    id: 'no-domain-byte',
    title: 'Key generation ignores the parameter set',
    description: 'Hash zero instead of k, the domain separator in FIPS 203 Algorithm 13.',
    file,
    find: 'hashG33(sponge, s.subarray(0, 32), K, seedHash);',
    replace: 'hashG33(sponge, s.subarray(0, 32), 0, seedHash);',
  },
  {
    id: 'swapped-matrix',
    title: 'Matrix indices swapped in encryption',
    description: 'Expand A where its transpose is needed.',
    file,
    find: 'sampleNTTFromTpl(sponge, tplA!, polyA!, 0, i, j);',
    replace: 'sampleNTTFromTpl(sponge, tplA!, polyA!, 0, j, i);',
  },
  {
    id: 'secrets-not-wiped',
    title: 'Secrets left in memory after decapsulation',
    description: 'Skip wiping the decrypted message and derived keys. Every answer stays correct.',
    file,
    find: 'cleanBytes(kr, Kbar, msg, cipherText2);',
    replace: 'cleanBytes(cipherText2);',
  },
  {
    id: 'sampler-fast-path',
    title: 'Sampler leaves its fast path earlier',
    description: 'Switch to the general sampling loop at 224 coefficients instead of 240.',
    file,
    find: 'if (j <= 240) {',
    replace: 'if (j <= 224) {',
    maybeEquivalent: 'Both loops accept the same values in the same order. Only the speed should differ.',
  },
]

const suite = (name: string, path: string, env: Record<string, string> = {}): Command => ({
  name,
  command: ['{node}', '--no-warnings', `test/${path}.test.ts`],
  env: { JSBT_WORKERS: '1', ...env },
})
const onlyKem = { JSBT_FILTER: 'ML-KEM' }

const vectors = 'test/vectors/acvp-vectors/acvp'

const config: ShakeConfig = {
  name: '@noble/post-quantum, ML-KEM',
  // Large vector sets for older algorithms, which no test here reads.
  exclude: [
    'KDA-HKDF-Sp800-56Cr1', 'KDA-HKDF-Sp800-56Cr2', 'KDA-TwoStep-Sp800-56Cr2',
    'kdf-components-ikev2-1.0', 'kdf-components-IKEv1-1.0', 'ACVP-AES-XTS-2.0', 'ACVP-AES-KW-1.0', 'ACVP-AES-KWP-1.0',
  ].map((d) => `${vectors}/${d}`),
  build: { name: 'Type check', command: ['{node}', 'node_modules/typescript/bin/tsc', '--noEmit'] },
  tests: [
    suite('ML-KEM tests', 'ml-kem'),
    suite('ACVP vectors', 'acvp', onlyKem),
    suite('Wycheproof vectors', 'wycheproof', onlyKem),
    suite('Basic tests', 'basic'),
    suite('Hybrid tests', 'hybrid'),
    suite('Property tests', 'property'),
    suite('WebCrypto tests', 'webcrypto'),
  ],
  timeoutSeconds: 90,
  mutations,
  notes: [
    'This runs the library’s own test files. ACVP and Wycheproof are limited to ML-KEM, and the Falcon, ML-DSA and SLH-DSA files are left out.',
    'It also leaves out the library’s check that generated code matches its generator. That check would notice many of these edits, but as text, not as behaviour.',
    'Timing leaks and unwiped memory do not change any answer, so ordinary tests cannot be expected to see them.',
  ],
}

export default config
