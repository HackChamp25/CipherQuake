/**
 * Writes the example files that pin format version 1. Run it once per format version:
 * if it had to be run again, old vaults would no longer open.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { drop, makeKeys, readAddress, seal, unlock } from '../src/index.ts'
import { EXAMPLE_FILES, EXAMPLE_PASSPHRASE } from './example.ts'

const folder = fileURLToPath(new URL('./fixtures/v1/', import.meta.url))
if (existsSync(folder)) throw new Error('The version 1 examples already exist and must not change.')
mkdirSync(folder, { recursive: true })
const { address, keyFile } = await makeKeys(EXAMPLE_PASSPHRASE)
const vault = await seal(readAddress(address), EXAMPLE_FILES)
const keys = await unlock(keyFile, EXAMPLE_PASSPHRASE)
writeFileSync(`${folder}example.cqaddr`, address)
writeFileSync(`${folder}example.cqkey`, keyFile)
writeFileSync(`${folder}all.cqvault`, vault)
for (const id of ['ml-kem', 'hqc', 'x25519'] as const) writeFileSync(`${folder}without-${id}.cqvault`, await drop(vault, keys, id))
