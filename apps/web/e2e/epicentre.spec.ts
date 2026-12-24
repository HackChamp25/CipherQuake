import { AxeBuilder } from '@axe-core/playwright'
import { expect, test } from './fixtures.ts'

test('Shor’s algorithm breaks every lock and reads the secret', async ({ page }) => {
  test.slow()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByRole('link', { name: 'Open the Epicentre' }).click()
  await expect(page.getByText('Toy parameters: not real security')).toBeVisible()
  const verdict = page.getByTestId('lab-verdict')
  for (const [n, factors] of [['15', '3 × 5'], ['21', '3 × 7'], ['91', '7 × 13']] as const) {
    await page.getByRole('radio', { name: n, exact: true }).check()
    await expect(verdict).toHaveCount(0)
    await page.getByRole('slider', { name: 'Your secret number' }).fill('11')
    await page.getByRole('button', { name: 'Run Shor’s algorithm' }).click()
    await expect(verdict).toContainText(`${n} = ${factors}`, { timeout: 40_000 })
    await expect(verdict).toContainText('reads your secret: 11.')
  }
  await expect(page.locator('.recorder-status')).toContainText('Quake')
  await expect(page.getByRole('img', { name: 'Odds of each reading' })).toBeVisible()
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((x) => x.target.join(' ')).join(', ')}`)).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
})

test('memory doubles, and the credit is on every page', async ({ page }) => {
  await page.goto('/epicentre')
  await page.getByRole('slider', { name: 'Qubits to simulate' }).fill('21')
  await expect(page.locator('.memory')).toContainText('32 MiB')
  await page.getByRole('slider', { name: 'Qubits to simulate' }).fill('50')
  await expect(page.locator('.memory')).toContainText('16 PiB')
  await expect(page.locator('.distance tbody tr:not(.distance-group)')).toHaveCount(9)
  const credit = page.getByRole('link', { name: 'built by Akash Joshi @HackChamp' })
  await expect(credit).toHaveAttribute('href', 'https://akashjoshi.vercel.app/')
  await page.goto('/museum/kyberslash')
  await expect(credit).toBeVisible()
})
