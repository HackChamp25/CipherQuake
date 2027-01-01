import { AxeBuilder } from '@axe-core/playwright'
import { challenges } from '@cipherquake/arena'
import { expect, test } from './fixtures.ts'

test('arena: lists every challenge and opens one', async ({ page }) => {
  await page.goto('/arena')
  await expect(page.locator('.arena-record')).toHaveCount(challenges.length)
  await page.locator('.arena-record', { hasText: 'Old Shift' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Old Shift')
  await expect(page.locator('.arena-code')).toContainText('def shift(text, places)')
})

test('arena: hints, a wrong flag, the right flag and saved progress', async ({ page }) => {
  await page.goto('/arena/clockwork')
  for (const n of [1, 2, 3]) await page.getByRole('button', { name: `Show hint ${n} of 3` }).click()
  await expect(page.locator('.arena-hints li')).toHaveCount(3)
  await expect(page.getByTestId('debrief')).toHaveCount(0)

  const flag = page.getByLabel('Your flag')
  await flag.fill('cq{nope}')
  await page.getByRole('button', { name: 'Check the flag' }).click()
  await expect(page.getByText('Not the flag.')).toBeVisible()
  await flag.fill('cq{two_letters_wind_it_back}')
  await flag.press('Enter')
  await expect(page.getByText('The lock is open')).toBeVisible()
  await expect(page.locator('.recorder-status')).toContainText('Quake')
  await expect(page.getByTestId('debrief')).toContainText('known-plaintext')
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])

  await page.goto('/arena')
  await expect(page.getByRole('link', { name: /Clockwork/ })).toContainText('Solved')
  await expect(page.getByText(`1 of ${challenges.length}`)).toBeVisible()
  await page.getByRole('button', { name: 'Clear progress' }).click()
  await expect(page.getByText(`0 of ${challenges.length}`)).toBeVisible()
})

test('arena: you can read the answer without solving', async ({ page }) => {
  await page.goto('/arena/needle-in-a-code')
  await page.getByRole('button', { name: 'Show me the answer' }).click()
  await expect(page.getByTestId('debrief')).toBeVisible()
  await page.goto('/arena')
  await expect(page.getByRole('link', { name: /Needle in a Code/ })).toContainText('Answer seen')
})

test('arena: every download is served as a zip file', async ({ request }) => {
  for (const c of challenges) {
    const response = await request.get(`/arena/${c.id}.zip`)
    expect(response.status(), c.id).toBe(200)
    expect((await response.body()).subarray(0, 2).toString(), c.id).toBe('PK')
  }
})
