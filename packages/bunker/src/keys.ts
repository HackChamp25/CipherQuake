import { xchacha20poly1305 } from '@noble/ciphers/chacha.js'
import { scrypt } from '@noble/hashes/scrypt.js'
import { sha3_256 } from '@noble/hashes/sha3.js'
import { ALGORITHMS, ALL, type AlgorithmId } from './algorithms.ts'
import { ascii, BunkerError, framed, join, random, Reader, same } from './bytes.ts'

type PerAlgorithm = Record<AlgorithmId, Uint8Array>
export interface Address { keyId: Uint8Array; publicKeys: PerAlgorithm }
export interface Keys extends Address { seeds: PerAlgorithm }

const ADDRESS_MAGIC = ascii('CQBADDR1')
const KEY_MAGIC = ascii('CQBKEYS1')
const PREFIX = new Uint8Array([1, ALL, 0, 0])
export const MIN_PASSPHRASE = 12

const keyIdOf = (publicKeys: PerAlgorithm): Uint8Array =>
  sha3_256(join(framed(ascii('cipherquake-bunker/v1/key-id')), ...ALGORITHMS.map((a) => framed(publicKeys[a.id]))))

const perAlgorithm = (get: (a: (typeof ALGORITHMS)[number]) => Uint8Array): PerAlgorithm =>
  Object.fromEntries(ALGORITHMS.map((a) => [a.id, get(a)])) as PerAlgorithm

async function derive(seeds: PerAlgorithm): Promise<Keys> {
  const found = new Map<AlgorithmId, Uint8Array>()
  for (const a of ALGORITHMS) found.set(a.id, await a.publicKey(seeds[a.id]))
  const publicKeys = perAlgorithm((a) => found.get(a.id)!)
  return { seeds, publicKeys, keyId: keyIdOf(publicKeys) }
}

const stretch = (passphrase: string, salt: Uint8Array): Uint8Array =>
  scrypt(ascii(passphrase.normalize('NFKC')), salt, { N: 2 ** 17, r: 8, p: 1, dkLen: 32 })

/** 125 random bits, without look-alike characters. */
export function suggestPassphrase(): string {
  const letters = 'abcdefghjkmnpqrstvwxyz0123456789'
  const picked = Array.from(random(25), (b) => letters[b & 31])
  return [0, 5, 10, 15, 20].map((i) => picked.slice(i, i + 5).join('')).join('-')
}

export async function makeKeys(passphrase: string): Promise<{ address: Uint8Array; keyFile: Uint8Array; keyId: Uint8Array }> {
  if ([...passphrase.normalize('NFKC')].length < MIN_PASSPHRASE) {
    throw new BunkerError('weak-passphrase', `Use at least ${MIN_PASSPHRASE} characters for the passphrase.`)
  }
  const { seeds, publicKeys, keyId } = await derive(perAlgorithm((a) => random(a.seedSize)))
  const salt = random(32)
  const nonce = random(24)
  const head = join(KEY_MAGIC, PREFIX, keyId, salt, nonce)
  const sealed = xchacha20poly1305(stretch(passphrase, salt), nonce, head).encrypt(join(...ALGORITHMS.map((a) => seeds[a.id])))
  return {
    keyId,
    keyFile: join(head, sealed),
    address: join(ADDRESS_MAGIC, PREFIX, ...ALGORITHMS.map((a) => publicKeys[a.id]), keyId),
  }
}

export function readAddress(bytes: Uint8Array): Address {
  const wrongFile = () => new BunkerError('not-this-file', 'This is not a Bunker address file this version can read.')
  const damaged = () => new BunkerError('damaged-address', 'This address file is damaged. Get a fresh copy.')
  const r = new Reader(bytes, damaged)
  if (!same(bytes.subarray(0, 8), ADDRESS_MAGIC)) throw wrongFile()
  r.take(8)
  if (!same(r.take(4), PREFIX)) throw wrongFile()
  const publicKeys = perAlgorithm((a) => r.take(a.publicKeySize).slice())
  const keyId = r.take(32).slice()
  r.end()
  if (!same(keyId, keyIdOf(publicKeys))) throw damaged()
  return { keyId, publicKeys }
}

const keyFileProblem = () => new BunkerError('not-this-file', 'This is not a Bunker key file this version can read, or it is incomplete.')

/** The key ID can be read without the passphrase, so a mismatched vault is caught early. */
export function keyFileId(bytes: Uint8Array): Uint8Array {
  if (bytes.length !== 244 || !same(bytes.subarray(0, 12), join(KEY_MAGIC, PREFIX))) throw keyFileProblem()
  return bytes.slice(12, 44)
}

export async function unlock(bytes: Uint8Array, passphrase: string): Promise<Keys> {
  const keyId = keyFileId(bytes)
  const cannot = () => new BunkerError('cannot-unlock', 'The key file did not unlock. The passphrase is wrong or the key file is damaged.')
  let plain: Uint8Array
  try {
    plain = xchacha20poly1305(stretch(passphrase, bytes.subarray(44, 76)), bytes.subarray(76, 100), bytes.subarray(0, 100)).decrypt(bytes.subarray(100))
  } catch { throw cannot() }
  const r = new Reader(plain, cannot)
  const keys = await derive(perAlgorithm((a) => r.take(a.seedSize).slice()))
  r.end()
  if (!same(keys.keyId, keyId)) throw cannot()
  return keys
}
