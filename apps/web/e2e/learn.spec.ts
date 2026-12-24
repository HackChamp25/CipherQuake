import { AxeBuilder } from '@axe-core/playwright'
import { expect, test } from './fixtures.ts'

test('start here: the experiments compute, and the quiz marks answers', async ({ page }) => {
  await page.goto('/')
  await page.locator('.hero').getByRole('link', { name: 'Start here' }).click()
  const secret = page.getByTestId('shared-secret')
  await expect(secret).toContainText('Both now hold 2. A listener saw only 5, 23, 8 and 19.')
  await page.getByRole('slider', { name: 'Alice’s private number' }).fill('7')
  await expect(secret).toContainText('Both now hold 15. A listener saw only 5, 23, 17 and 19.')
  await page.getByRole('radio', { name: 'Slightly wrong' }).check()
  await expect(page.getByTestId('noise')).toContainText('a = 2.8 and b = 2.4')

  await page.getByRole('radio', { name: 'It already reads everything' }).check()
  await expect(page.getByText('Not that one. Have another go.')).toBeVisible()
  for (const name of ['It could unlock today’s recordings later', 'Public-key methods such as RSA', 'Small random errors', 'Not necessarily', 'An attacker must break both']) {
    await page.getByRole('radio', { name }).check()
  }
  await expect(page.getByTestId('quiz-score')).toContainText('5 of 5 correct')
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
})

test('words: search finds old names and says when nothing matches', async ({ page }) => {
  await page.goto('/words')
  const search = page.getByRole('searchbox', { name: 'Find a word' })
  await search.fill('kyber')
  await expect(page.locator('.word dt')).toHaveText(['ML-KEM'])
  await page.getByRole('link', { name: 'See it: KyberSlash' }).click()
  await expect(page).toHaveURL(/kyberslash/)
  await page.goBack()
  await search.fill('zzz')
  await expect(page.locator('.words-search').getByRole('status')).toContainText('Nothing matches')
})
