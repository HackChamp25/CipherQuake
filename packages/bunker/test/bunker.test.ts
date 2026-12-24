import { createPrivateKey, createPublicKey, decapsulate, diffieHellman, encapsulate, generateKeyPairSync } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { xchacha20poly1305 } from '@noble/ciphers/chacha.js'
import { beforeAll, describe, expect, it } from 'vitest'
import { ascii, join, uint } from '../src/bytes.ts'
import { pack, unpack } from '../src/contents.ts'
import {
  ALGORITHMS, BunkerError, drop, inspect, keyFileId, makeKeys, MAX_BYTES, open, readAddress, seal, suggestPassphrase, unlock, type Keys, type Problem,
} from '../src/index.ts'
import { EXAMPLE_FILES, EXAMPLE_PASSPHRASE } from './example.ts'

const fixture = (name: string) => new Uint8Array(readFileSync(new URL(`./fixtures/${name}`, import.meta.url)))
const plain = (files: { name: string; bytes: Uint8Array }[]) => files.map((f) => [f.name, Buffer.from(f.bytes).toString('hex')])
const flip = (bytes: Uint8Array, at: number, mask = 1) => { const copy = bytes.slice(); copy[at]! ^= mask; return copy }
const problemOf = async (run: () => unknown): Promise<Problem | 'none' | 'crash'> => {
  try { await run(); return 'none' } catch (e) { return e instanceof BunkerError ? e.problem : 'crash' }
}
const algorithm = (id: string) => ALGORITHMS.find((a) => a.id === id)!

const PASS = 'correct horse battery staple'
let address: Uint8Array
let keyFile: Uint8Array
let vault: Uint8Array
let keys: Keys
beforeAll(async () => {
  ({ address, keyFile } = await makeKeys(PASS))
  keys = await unlock(keyFile, PASS)
  vault = await seal(readAddress(address), EXAMPLE_FILES)
})

describe('algorithms', () => {
  it('HQC-5 matches official v5.1 vectors', async () => {
    const hqc = algorithm('hqc')
    const { vectors } = JSON.parse(new TextDecoder().decode(fixture('hqc-5-kat.json'))) as { vectors: Record<string, string>[] }
    expect(vectors).toHaveLength(5)
    for (const v of vectors) {
      const [seed, publicKey, ciphertext, secret] = ['seed', 'publicKey', 'ciphertext', 'secret'].map((k) => new Uint8Array(Buffer.from(v[k]!, 'base64')))
      expect(await hqc.publicKey(seed!)).toEqual(publicKey)
      expect(await hqc.decapsulate(ciphertext!, seed!)).toEqual(secret)
      expect(await hqc.decapsulate(flip(ciphertext!, 9), seed!)).not.toEqual(secret)
    }
  })

  // Node gained ML-KEM after the oldest version we support.
  it.skipIf(typeof encapsulate !== 'function')('ML-KEM-1024 agrees with Node’s own crypto both ways', async () => {
    const kem = algorithm('ml-kem')
    const seed = crypto.getRandomValues(new Uint8Array(64))
    const privateKey = createPrivateKey({ key: Buffer.concat([Buffer.from('3054020100300b060960864801650304040304428040', 'hex'), seed]), format: 'der', type: 'pkcs8' })
    const publicKey = createPublicKey(privateKey)
    const raw = new Uint8Array(publicKey.export({ format: 'der', type: 'spki' }).subarray(-1568))
    expect(await kem.publicKey(seed)).toEqual(raw)
    const theirs = encapsulate(publicKey)
    expect(await kem.decapsulate(new Uint8Array(theirs.ciphertext), seed)).toEqual(new Uint8Array(theirs.sharedKey))
    const ours = await kem.encapsulate(raw)
    expect(new Uint8Array(decapsulate(privateKey, ours.ciphertext))).toEqual(ours.secret)
  })

  it('X25519 agrees with Node’s own crypto', async () => {
    const x = algorithm('x25519')
    const node = generateKeyPairSync('x25519')
    const raw = new Uint8Array(node.publicKey.export({ format: 'der', type: 'spki' }).subarray(-32))
    const { ciphertext, secret } = await x.encapsulate(raw)
    const once = createPublicKey({ key: Buffer.concat([Buffer.from('302a300506032b656e032100', 'hex'), ciphertext]), format: 'der', type: 'spki' })
    expect(new Uint8Array(diffieHellman({ privateKey: node.privateKey, publicKey: once }))).toEqual(secret)
  })

  it('refuses an X25519 key that would give an all-zero secret', async () => {
    const bad = readAddress(address)
    bad.publicKeys.x25519 = new Uint8Array(32)
    expect(await problemOf(() => seal(bad, EXAMPLE_FILES))).toBe('damaged-address')
  })
})

describe('format version 1', () => {
  it('still opens the example files written when the format was fixed', async () => {
    const example = await unlock(fixture('v1/example.cqkey'), EXAMPLE_PASSPHRASE)
    expect(readAddress(fixture('v1/example.cqaddr')).keyId).toEqual(example.keyId)
    for (const name of ['all', 'without-ml-kem', 'without-hqc', 'without-x25519']) {
      expect(plain(await open(fixture(`v1/${name}.cqvault`), example)), name).toEqual(plain(EXAMPLE_FILES))
    }
  })

  it('has the sizes in FORMAT.md', () => {
    expect(address.length).toBe(8881)
    expect(keyFile.length).toBe(244)
    expect(vault.length).toBe(16185 + pack(EXAMPLE_FILES).length)
  })
})

describe('seal and open', () => {
  it('returns the same files', async () => {
    expect(plain(await open(vault, keys))).toEqual(plain(EXAMPLE_FILES))
  })

  it('never repeats itself', async () => {
    const again = await seal(readAddress(address), EXAMPLE_FILES)
    // Everything after the public header fields must differ.
    for (const [from, to] of [[44, 76], [1612, 1644], [16033, 16065], [16065, 16089], [16137, 16161], [16169, 16201]] as const) {
      expect(again.subarray(from, to)).not.toEqual(vault.subarray(from, to))
    }
  })

  it('hides names and contents', () => {
    const text = Buffer.from(vault)
    expect(text.includes('reading.txt')).toBe(false)
    expect(text.includes('Magnitude')).toBe(false)
  })

  it('needs the right secret from every algorithm', async () => {
    for (const a of ALGORITHMS) {
      const broken: Keys = { ...keys, seeds: { ...keys.seeds, [a.id]: crypto.getRandomValues(new Uint8Array(a.seedSize)) } }
      expect(await problemOf(() => open(vault, broken)), a.id).toBe('damaged-vault')
    }
  })

  it('names the problem: wrong passphrase, wrong key file', async () => {
    expect(await problemOf(() => unlock(keyFile, `${PASS} `))).toBe('cannot-unlock')
    const other = await makeKeys(PASS)
    expect(await problemOf(async () => open(vault, await unlock(other.keyFile, PASS)))).toBe('wrong-key-file')
  })

  it('gives every key file its own salt and nonce, even for the same passphrase', async () => {
    const other = (await makeKeys(PASS)).keyFile
    for (const [from, to] of [[44, 76], [76, 100]] as const) expect(other.subarray(from, to)).not.toEqual(keyFile.subarray(from, to))
  })

  it('accepts a passphrase typed with a different Unicode form', async () => {
    const made = await makeKeys('caf\u00e9 au lait, deux')
    expect((await unlock(made.keyFile, 'cafe\u0301 au lait, deux')).keyId).toEqual(made.keyId)
  })

  it('seals to whoever owns the address, which is why the fingerprint matters', async () => {
    const attacker = await makeKeys(PASS)
    const swapped = await seal(readAddress(attacker.address), EXAMPLE_FILES)
    expect(await problemOf(() => open(swapped, keys))).toBe('wrong-key-file')
    expect(keyFileId(attacker.keyFile)).toEqual(readAddress(attacker.address).keyId)
  })
})

describe('tampering', () => {
  it('rejects a change to any field of a vault', async () => {
    // All small fields, plus a spread through the long ciphertexts and the body.
    const spots = [...Array(48).keys()]
    for (let i = 48; i < 16033; i += 397) spots.push(i)
    for (let i = 16033; i < vault.length; i += i < 16169 ? 5 : 37) spots.push(i)
    for (let i = 16161; i < 16169; i++) spots.push(i)
    spots.push(16136, vault.length - 1)
    const survived: number[] = []
    for (const at of spots) {
      const problem = await problemOf(() => open(flip(vault, at, 1 << at % 8), keys))
      if (problem === 'none' || problem === 'crash') survived.push(at)
    }
    expect(survived).toEqual([])
  })

  it('rejects any changed byte of an address and any changed header of a key file', async () => {
    for (let at = 0; at < address.length; at += at < 12 || at > 8800 ? 1 : 53) {
      expect(['not-this-file', 'damaged-address']).toContain(await problemOf(() => readAddress(flip(address, at))))
    }
    for (const at of [0, 8, 9, 10, 11, 12, 43, 44, 75, 76, 99, 100, 227, 228, 243]) {
      expect(['not-this-file', 'cannot-unlock']).toContain(await problemOf(() => unlock(flip(keyFile, at), PASS)))
    }
  })

  it('rejects truncated, extended and empty files', async () => {
    for (const size of [0, 7, 8, 11, 12, 44, 1612, 16033, 16065, 16137, 16168, 16169, vault.length - 1]) {
      expect(['not-this-file', 'damaged-vault'], String(size)).toContain(await problemOf(() => open(vault.subarray(0, size), keys)))
    }
    expect(await problemOf(() => open(join(vault, new Uint8Array(1)), keys))).toBe('damaged-vault')
    expect(await problemOf(() => readAddress(join(address, new Uint8Array(1))))).toBe('damaged-address')
    expect(await problemOf(() => unlock(join(keyFile, new Uint8Array(1)), PASS))).toBe('not-this-file')
  })

  it('rejects a body length that lies', async () => {
    for (const length of [0, 15, 2 ** 40, Number.MAX_SAFE_INTEGER]) {
      const lying = vault.slice()
      lying.set(uint(length, 8), 16161)
      expect(await problemOf(() => open(lying, keys)), String(length)).toBe('damaged-vault')
    }
    const huge = vault.slice()
    huge.fill(0xff, 16161, 16169)
    expect(await problemOf(() => open(huge, keys))).toBe('damaged-vault')
  })

  it('rejects a header from one vault on the body of another', async () => {
    const other = await seal(readAddress(address), EXAMPLE_FILES)
    expect(await problemOf(() => open(join(other.subarray(0, 16137), vault.subarray(16137)), keys))).toBe('damaged-vault')
  })

  it('cannot be downgraded by editing the suite byte', async () => {
    for (const suite of [0, 1, 2, 3, 4, 5, 6, 8, 15, 255]) {
      const edited = vault.slice()
      edited[9] = suite
      expect(['not-this-file', 'damaged-vault']).toContain(await problemOf(() => open(edited, keys)))
    }
  })
})

describe('drop an algorithm', () => {
  it('re-wraps without it, keeps the body, and leaves the old vault as strong as it was', async () => {
    for (const a of ALGORITHMS) {
      const lighter = await drop(vault, keys, a.id)
      expect(inspect(lighter).algorithms).toEqual(ALGORITHMS.filter((x) => x !== a).map((x) => x.id))
      expect(vault.length - lighter.length).toBe(a.ciphertextSize)
      expect(lighter.subarray(16137 - a.ciphertextSize)).toEqual(vault.subarray(16137))
      expect(lighter.subarray(44, 76)).not.toEqual(vault.subarray(44, 76))
      expect(plain(await open(lighter, keys))).toEqual(plain(EXAMPLE_FILES))
      // The dropped algorithm no longer matters; each of the others still does.
      for (const b of ALGORITHMS) {
        const without: Keys = { ...keys, seeds: { ...keys.seeds, [b.id]: crypto.getRandomValues(new Uint8Array(b.seedSize)) } }
        expect(await problemOf(() => open(lighter, without)), `${a.id} dropped, ${b.id} wrong`).toBe(a === b ? 'none' : 'damaged-vault')
      }
    }
    expect(plain(await open(vault, keys))).toEqual(plain(EXAMPLE_FILES))
  })

  it('keeps at least two algorithms and refuses to drop one twice', async () => {
    const lighter = await drop(vault, keys, 'hqc')
    expect(await problemOf(() => drop(lighter, keys, 'hqc'))).toBe('cannot-drop')
    expect(await problemOf(() => drop(lighter, keys, 'x25519'))).toBe('cannot-drop')
  })
})

describe('contents', () => {
  it('refuses bad names before sealing', () => {
    const file = (name: string) => ({ name, bytes: new Uint8Array(1) })
    for (const name of ['', '.', '..', '../up', 'a/b', 'a\\b', 'a\u0000', 'a\nb', '\ud800', 'x'.repeat(65536)]) {
      expect(() => pack([file(name)]), JSON.stringify(name.slice(0, 9))).toThrow(BunkerError)
    }
    expect(() => pack([file('a'), file('a')])).toThrow('Two files')
    expect(() => pack([])).toThrow('at least one')
    expect(() => pack([{ name: 'big', bytes: new Uint8Array(MAX_BYTES) }])).toThrow('256 MiB')
  })

  it('refuses hostile contents from someone who has the address', () => {
    const entry = (name: string, size = 0) => join(uint(name.length, 2), ascii(name), uint(size, 8))
    const hostile = [
      new Uint8Array(), uint(0, 4), uint(4_000_000_000, 4), uint(1, 4),
      join(uint(1, 4), entry('../../evil')), join(uint(2, 4), entry('a'), entry('a')),
      join(uint(1, 4), entry('a', 2 ** 50)), join(uint(1, 4), entry('a'), new Uint8Array(1)),
      join(uint(1, 4), uint(1, 2), new Uint8Array([0xff]), uint(0, 8)),
    ]
    for (const bytes of hostile) expect(() => unpack(bytes)).toThrow(BunkerError)
  })
})

it('suggests long random passphrases and refuses short ones', async () => {
  const some = Array.from({ length: 200 }, suggestPassphrase)
  expect(new Set(some).size).toBe(200)
  for (const p of some) expect(p).toMatch(/^([a-hj-kmnp-tv-z0-9]{5}-){4}[a-hj-kmnp-tv-z0-9]{5}$/)
  expect(await problemOf(() => makeKeys('elevenchars'))).toBe('weak-passphrase')
})

it('uses XChaCha20-Poly1305 as published', () => {
  // draft-irtf-cfrg-xchacha-03, appendix A.3.1
  const hex = (s: string) => new Uint8Array(Buffer.from(s, 'hex'))
  const text = ascii("Ladies and Gentlemen of the class of '99: If I could offer you only one tip for the future, sunscreen would be it.")
  const key = Uint8Array.from({ length: 32 }, (_, i) => 0x80 + i)
  const nonce = Uint8Array.from({ length: 24 }, (_, i) => 0x40 + i)
  const out = xchacha20poly1305(key, nonce, hex('50515253c0c1c2c3c4c5c6c7')).encrypt(text)
  expect(Buffer.from(out.subarray(-16)).toString('hex')).toBe('c0875924c1c7987947deafd8780acf49')
})
