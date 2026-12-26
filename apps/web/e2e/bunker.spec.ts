import { readFileSync } from 'node:fs'
import { AxeBuilder } from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'

const example = (name: string) => new URL(`../../../packages/bunker/test/fixtures/v1/${name}`, import.meta.url)
const EXAMPLE_PASSPHRASE = 'example passphrase, not a secret'
const upload = (name: string, buffer: Buffer) => ({ name, mimeType: 'application/octet-stream', buffer })

async function saved(page: Page, button: string) {
  // The button appears once the vault is ready. Unlocking is slow on purpose, so wait for that first.
  await expect(page.getByRole('button', { name: button, exact: true })).toBeVisible({ timeout: 30_000 })
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: button, exact: true }).click()])
  return { name: download.suggestedFilename(), bytes: readFileSync(await download.path()) }
}
const accessible = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
}

test('make keys, seal, open, drop an algorithm, open again', async ({ page }) => {
  test.slow()
  await page.goto('/')
  await page.getByRole('link', { name: 'Open the Bunker' }).click()
  await expect(page.getByText('EXPERIMENTAL: not independently reviewed.')).toBeVisible()
  await expect(page.locator('.recorder')).toContainText('Experimental: not reviewed')
  const passphrase = await page.getByLabel('Passphrase for the key file').inputValue()
  expect(passphrase).toMatch(/^([a-z0-9]{5}-){4}[a-z0-9]{5}$/)
  await page.getByRole('button', { name: 'Make keys' }).click()
  await expect(page.getByText('Save both files now')).toBeVisible()

  // Sealing is refused until the key file has been saved.
  await page.getByLabel('Files to seal').setInputFiles([upload('notes.txt', Buffer.from('Depth 11 km')), upload('data.bin', Buffer.alloc(200_000, 7))])
  await page.getByRole('button', { name: 'Seal files' }).click()
  await expect(page.getByRole('alert')).toContainText('Save your key file first')
  const key = await saved(page, 'Save key file')
  expect((await saved(page, 'Save address')).bytes).toHaveLength(8881)
  await page.getByRole('button', { name: 'Seal files' }).click()
  const vault = await saved(page, 'Save vault')
  expect(vault.bytes.includes('notes.txt')).toBe(false)

  await page.getByLabel('Vault', { exact: true }).setInputFiles(upload(vault.name, vault.bytes))
  await page.getByLabel('Key file', { exact: true }).setInputFiles(upload(key.name, key.bytes))
  await page.getByLabel('Passphrase', { exact: true }).fill(passphrase)
  await page.getByRole('button', { name: 'Open vault' }).click()
  expect((await saved(page, 'Save notes.txt')).bytes.toString()).toBe('Depth 11 km')

  await expect(page.getByText('Copies stolen earlier keep their old protection.')).toBeVisible()
  await page.getByRole('radio', { name: 'ML-KEM-1024' }).check()
  await page.getByRole('button', { name: 'Drop and re-wrap' }).click()
  await expect(page.getByText('Re-wrapped without ML-KEM-1024')).toBeVisible()
  await expect(page.locator('.drop .layer-gone')).toContainText('Dropped')
  await accessible(page)
  const lighter = await saved(page, 'Save new vault')
  expect(vault.bytes.length - lighter.bytes.length).toBe(1568)

  await page.getByLabel('Vault', { exact: true }).setInputFiles(upload(lighter.name, lighter.bytes))
  await page.getByRole('button', { name: 'Open vault' }).click()
  expect((await saved(page, 'Save data.bin')).bytes).toEqual(Buffer.alloc(200_000, 7))
  await expect(page.getByText('down to two algorithms')).toBeVisible()
})

test('refuses the wrong passphrase, a damaged vault and the wrong kind of file', async ({ page }) => {
  await page.goto('/bunker')
  const vault = readFileSync(example('all.cqvault'))
  const open = page.getByRole('button', { name: 'Open vault' })
  await open.click()
  await expect(page.getByRole('alert')).toContainText('Choose a vault and a key file')
  await page.getByLabel('Vault', { exact: true }).setInputFiles(upload('all.cqvault', vault))
  await page.getByLabel('Key file', { exact: true }).setInputFiles(upload('example.cqkey', readFileSync(example('example.cqkey'))))
  await page.getByLabel('Passphrase', { exact: true }).fill('not the passphrase')
  await open.click()
  await expect(page.getByRole('alert')).toContainText('did not unlock')
  await accessible(page)

  await page.getByLabel('Passphrase', { exact: true }).fill(EXAMPLE_PASSPHRASE)
  await open.click()
  await expect(page.getByText('séisme 地震.bin')).toBeVisible()

  const damaged = Buffer.from(vault)
  damaged[9000]! ^= 1
  await page.getByLabel('Vault', { exact: true }).setInputFiles(upload('all.cqvault', damaged))
  await open.click()
  await expect(page.getByRole('alert')).toContainText('failed its check')
  await expect(page.getByRole('button', { name: 'Save reading.txt' })).toHaveCount(0)

  await page.getByLabel('Vault', { exact: true }).setInputFiles(upload('photo.cqvault', Buffer.from('not a vault')))
  await open.click()
  await expect(page.getByRole('alert')).toContainText('not a Bunker vault')
})
