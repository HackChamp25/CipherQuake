import { xchacha20poly1305 } from '@noble/ciphers/chacha.js'
import { sha3_256 } from '@noble/hashes/sha3.js'
import type { AlgorithmId } from './about.ts'
import { ALGORITHMS, ALL, inSuite, isSuite } from './algorithms.ts'
import { ascii, BunkerError, framed, join, random, Reader, same, uint } from './bytes.ts'
import { MAX_BYTES, pack, unpack, type StoredFile } from './contents.ts'
import type { Address, Keys } from './keys.ts'

const MAGIC = ascii('CQBVALT1')
const BODY_LABEL = ascii('cipherquake-bunker/v1/body')

interface Encapsulated { ciphertext: Uint8Array; secret: Uint8Array; publicKey: Uint8Array }

/** Every secret, ciphertext and public key goes in, so breaking one algorithm is not enough. */
export function wrappingKey(suite: number, parts: Encapsulated[]): Uint8Array {
  return sha3_256(join(
    framed(ascii('cipherquake-bunker/v1/combine')), framed(new Uint8Array([suite])),
    ...parts.map((p) => framed(p.secret)), ...parts.map((p) => framed(p.ciphertext)), ...parts.map((p) => framed(p.publicKey)),
  ))
}

async function wrap(address: Address, suite: number, fileKey: Uint8Array): Promise<Uint8Array> {
  const parts: Encapsulated[] = []
  for (const a of inSuite(suite)) {
    const publicKey = address.publicKeys[a.id]
    try {
      parts.push({ ...await a.encapsulate(publicKey), publicKey })
    } catch {
      throw new BunkerError('damaged-address', `The ${a.name} key in this address is not valid.`)
    }
  }
  const head = join(MAGIC, new Uint8Array([1, suite, 0, 0]), address.keyId, ...parts.map((p) => p.ciphertext))
  const nonce = random(24)
  return join(head, nonce, xchacha20poly1305(wrappingKey(suite, parts), nonce, head).encrypt(fileKey))
}

const damaged = () => new BunkerError('damaged-vault', 'The vault failed its check. It was changed or damaged, so nothing was opened.')

function parse(bytes: Uint8Array) {
  const wrongFile = () => new BunkerError('not-this-file', 'This is not a Bunker vault this version can read.')
  if (!same(bytes.subarray(0, 8), MAGIC)) throw wrongFile()
  const r = new Reader(bytes, damaged)
  r.take(8)
  const [version, suite, zero1, zero2] = r.take(4)
  if (version !== 1 || !isSuite(suite!) || zero1 !== 0 || zero2 !== 0) throw wrongFile()
  const keyId = r.take(32)
  const ciphertexts = inSuite(suite!).map((algorithm) => ({ algorithm, ciphertext: r.take(algorithm.ciphertextSize) }))
  const head = bytes.subarray(0, r.position)
  const wrapNonce = r.take(24)
  const wrappedKey = r.take(48)
  const bodyStart = r.position
  const bodyNonce = r.take(24)
  const body = r.take(r.uint(8))
  r.end()
  return { suite: suite!, keyId, ciphertexts, head, wrapNonce, wrappedKey, bodyNonce, body, bodyBlock: bytes.subarray(bodyStart) }
}

export interface VaultInfo { suite: number; keyId: Uint8Array; algorithms: AlgorithmId[] }

/** What anyone can read without a key. */
export function inspect(vault: Uint8Array): VaultInfo {
  const { suite, keyId } = parse(vault)
  return { suite, keyId: keyId.slice(), algorithms: inSuite(suite).map((a) => a.id) }
}

export async function seal(address: Address, files: StoredFile[]): Promise<Uint8Array> {
  const contents = pack(files)
  const fileKey = random(32)
  const nonce = random(24)
  const header = await wrap(address, ALL, fileKey)
  const body = xchacha20poly1305(fileKey, nonce, BODY_LABEL).encrypt(contents)
  return join(header, nonce, uint(body.length, 8), body)
}

async function openKeyAndContents(vault: Uint8Array, keys: Keys) {
  const v = parse(vault)
  if (!same(v.keyId, keys.keyId)) {
    throw new BunkerError('wrong-key-file', 'This vault was sealed to a different address. Use the key file with the matching fingerprint.')
  }
  if (v.body.length > MAX_BYTES + 16) throw damaged()
  try {
    const parts: Encapsulated[] = []
    for (const { algorithm: a, ciphertext } of v.ciphertexts) {
      parts.push({ ciphertext, secret: await a.decapsulate(ciphertext, keys.seeds[a.id]), publicKey: keys.publicKeys[a.id] })
    }
    const fileKey = xchacha20poly1305(wrappingKey(v.suite, parts), v.wrapNonce, v.head).decrypt(v.wrappedKey)
    const contents = xchacha20poly1305(fileKey, v.bodyNonce, BODY_LABEL).decrypt(v.body)
    return { ...v, fileKey, contents }
  } catch { throw damaged() }
}

export async function open(vault: Uint8Array, keys: Keys): Promise<StoredFile[]> {
  return unpack((await openKeyAndContents(vault, keys)).contents)
}

/** Wraps the same file key without one algorithm. The encrypted contents are copied unchanged. */
export async function drop(vault: Uint8Array, keys: Keys, id: AlgorithmId): Promise<Uint8Array> {
  const before = await openKeyAndContents(vault, keys)
  unpack(before.contents)
  const algorithm = ALGORITHMS.find((a) => a.id === id)!
  const suite = before.suite & ~algorithm.bit
  if (suite === before.suite) throw new BunkerError('cannot-drop', `This vault does not use ${algorithm.name}.`)
  if (!isSuite(suite)) throw new BunkerError('cannot-drop', 'A vault must keep at least two algorithms.')
  const after = join(await wrap(keys, suite, before.fileKey), before.bodyBlock)
  const check = await openKeyAndContents(after, keys)
  if (!same(check.contents, before.contents)) throw damaged()
  return after
}
