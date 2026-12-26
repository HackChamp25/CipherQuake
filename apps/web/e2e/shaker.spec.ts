import { AxeBuilder } from '@axe-core/playwright'
import { expect, test } from './fixtures.ts'

test('kill board shows both suites and leads to the exhibits', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Open the Shaker' }).click()
  await expect(page.getByText('It caught 1 of 11 bugs.')).toBeVisible()
  await expect(page.getByText('caught 11 of 11.')).toBeVisible()
  const board = page.locator('.board')
  await expect(board.locator('tbody tr')).toHaveCount(13)
  await expect(board.locator('tbody tr').first()).toContainText('Survived')
  await expect(board.locator('tbody tr').first()).toContainText('Killed')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
  await board.getByRole('link', { name: 'See the exhibit' }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'KyberSlash' })).toBeVisible()
})
