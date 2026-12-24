import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { findBug } from '@cipherquake/bug-library'
import { ShakeError, type Command, type ShakeConfig } from './types.ts'

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)

/** Load a .json file, or a .ts/.js/.mjs module with a default export. */
export async function loadConfig(path: string): Promise<{ config: ShakeConfig; configDir: string }> {
  const file = resolve(path)
  let raw: unknown
  try {
    raw = file.endsWith('.json')
      ? JSON.parse(readFileSync(file, 'utf8'))
      : ((await import(pathToFileURL(file).href)) as { default?: unknown }).default
  } catch (error) {
    throw new ShakeError(`Could not load ${path}: ${error instanceof Error ? error.message : String(error)}`)
  }
  return { config: checkConfig(raw), configDir: dirname(file) }
}

export function checkConfig(raw: unknown): ShakeConfig {
  const problems: string[] = []
  const need = (ok: boolean, text: string) => { if (!ok) problems.push(text) }
  const isText = (x: unknown): x is string => typeof x === 'string' && x.length > 0
  const isCommand = (x: unknown): x is Command =>
    isRecord(x) && isText(x.name) && Array.isArray(x.command) && x.command.length > 0 && x.command.every(isText)
    && (x.env === undefined || (isRecord(x.env) && Object.values(x.env).every((v) => typeof v === 'string')))

  if (!isRecord(raw)) throw new ShakeError('The config must be an object.')
  need(isText(raw.name), 'name must be text')
  need(raw.target === undefined || isText(raw.target), 'target must be a folder path')
  need(raw.build === undefined || isCommand(raw.build), 'build needs a name and a command list')
  need(Array.isArray(raw.tests) && raw.tests.length > 0 && raw.tests.every(isCommand), 'tests needs at least one entry, each with a name and a command list')
  need(raw.timeoutSeconds === undefined || (typeof raw.timeoutSeconds === 'number' && raw.timeoutSeconds > 0), 'timeoutSeconds must be a positive number')
  for (const key of ['exclude', 'notes'] as const)
    need(raw[key] === undefined || (Array.isArray(raw[key]) && raw[key].every(isText)), `${key} must be a list of text`)
  need(raw.include === undefined || (Array.isArray(raw.include) && raw.include.every((i) => isRecord(i) && isText(i.from) && isText(i.to))),
    'include entries need from and to')
  need(Array.isArray(raw.mutations) && raw.mutations.length > 0, 'mutations needs at least one entry')

  const seen = new Set<unknown>()
  for (const [i, m] of (Array.isArray(raw.mutations) ? raw.mutations : []).entries()) {
    const at = isRecord(m) && isText(m.id) ? `mutation ${m.id}` : `mutation ${i + 1}`
    if (!isRecord(m)) { problems.push(`${at} must be an object`); continue }
    for (const key of ['id', 'title', 'description', 'file', 'find'] as const) need(isText(m[key]), `${at}: ${key} is missing`)
    need(typeof m.replace === 'string', `${at}: replace is missing`)
    need(m.find !== m.replace, `${at}: find and replace are the same`)
    need(!seen.has(m.id), `${at}: id is used twice`)
    need(m.maybeEquivalent === undefined || isText(m.maybeEquivalent), `${at}: maybeEquivalent must give a reason`)
    need(m.exhibit === undefined || (isText(m.exhibit) && findBug(m.exhibit) !== undefined), `${at}: there is no exhibit called ${String(m.exhibit)}`)
    seen.add(m.id)
  }
  if (problems.length > 0) throw new ShakeError(`The config has problems:\n${problems.map((p) => `  - ${p}`).join('\n')}`)
  return raw as unknown as ShakeConfig
}
