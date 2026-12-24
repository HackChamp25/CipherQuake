import { AxeBuilder } from '@axe-core/playwright'
import { expect, test } from './fixtures.ts'

const now = new Date().getFullYear()

test('record, crack, replay with hybrid, compare', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Open the Simulator' }).click()
  await expect(page.getByText('Toy parameters: not real security')).toBeVisible()

  // Add a message of our own; Eve's tape must not contain it in the clear.
  await page.getByLabel('Your message').fill('The spare key is in the piano')
  await page.getByRole('button', { name: 'Send' }).click()
  const tape = page.getByTestId('tape')
  await expect(tape).toContainText('Message 5, from Alice')
  await expect(tape).not.toContainText('piano')

  await page.getByRole('slider', { name: 'Q-Day, by my assumption' }).fill(String(now + 9))
  await page.getByRole('button', { name: `Jump to ${now + 9}` }).click()
  const verdict = page.getByTestId('sim-verdict')
  await expect(verdict).toContainText('Eve reads everything')
  await expect(verdict).toContainText('The spare key is in the piano')
  await expect(page.locator('.recorder-status')).toContainText('Quake')
  await expect(page.getByText(/Shor’s algorithm/)).toBeVisible()

  await page.getByRole('button', { name: 'Replay the chat with hybrid' }).click()
  await expect(tape).toContainText('Bob’s lattice key')
  await page.getByRole('button', { name: `Jump to ${now + 9}` }).click()
  await expect(verdict).toContainText('The curve fell. The messages did not.')
  await expect(verdict).not.toContainText('piano')
  await expect(page.locator('.recorder-status')).toContainText('Calm')
  await expect(page.getByRole('row', { name: 'Curve only Yes 5 of 5' })).toBeVisible()
  await expect(page.getByRole('row', { name: 'Hybrid Yes 0 of 5' })).toBeVisible()

  // Editing the chat discards results that no longer describe it.
  await page.getByRole('button', { name: 'Start the chat again' }).click()
  await expect(verdict).toHaveCount(0)
  await expect(page.locator('.compare')).toHaveCount(0)
})

test('exposure planner follows the sliders', async ({ page }) => {
  await page.goto('/simulator')
  const set = (name: string, value: number) => page.getByRole('slider', { name }).fill(String(value))
  const result = page.getByTestId('exposure')
  await expect(result).toContainText('Just in time')
  await set('How long must your data stay secret?', 12)
  await expect(result).toContainText('Exposed by 2 years')
  await set('How long must your data stay secret?', 15)
  await expect(result).toContainText('only an instant migration would do')
  await set('How long must your data stay secret?', 12)
  await set('How long will your migration take?', 1)
  await expect(result).toContainText('In time, with 2 years to spare')
  await set('Q-Day, by my assumption', now + 3)
  await expect(result).toContainText('Even an instant migration')
})

test('results are accessible and fit the screen', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/simulator')
  await page.getByRole('button', { name: /^Jump to/ }).click()
  await page.getByRole('button', { name: 'Replay the chat with hybrid' }).click()
  await page.getByRole('button', { name: /^Jump to/ }).click()
  await expect(page.locator('.compare')).toBeVisible()
  await page.getByLabel('Your message').fill('W'.repeat(120))
  await page.getByRole('slider', { name: 'How long must your data stay secret?' }).fill('30')
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.getByTestId('tape')).toContainText('Message 5')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
})
