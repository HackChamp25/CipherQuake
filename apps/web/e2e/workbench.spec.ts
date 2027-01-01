import { AxeBuilder } from '@axe-core/playwright'
import { expect, test } from './fixtures.ts'

test('workbench: every experiment reacts', async ({ page }) => {
  await page.goto('/workbench')
  const clock = page.getByTestId('bench-clock')
  await expect(clock).toContainText('multiply by 9')
  await page.getByRole('slider', { name: 'Multiply by' }).fill('4')
  await expect(clock).toContainText('share the factor 2')

  await expect(page.getByTestId('bench-rsa')).toContainText('n = 13 × 23 = 299')
  await expect(page.getByTestId('bench-rsa').locator('li').last()).toContainText('= 42')
  await page.getByRole('slider', { name: 'Second secret prime' }).fill('1')
  await expect(page.getByTestId('bench-rsa')).toContainText('choose two different ones')

  const lattice = page.getByTestId('bench-lattice')
  const step = lattice.getByRole('button', { name: 'Take one step' })
  for (let i = 0; i < 8 && (await step.getAttribute('aria-disabled')) !== 'true'; i++) await step.click()
  await expect(lattice).toContainText('Finished')
  await expect(lattice).toContainText('length 3.2')
  await lattice.getByRole('button', { name: 'Another lattice' }).click()
  await expect(lattice).not.toContainText('Finished')

  await page.getByRole('slider', { name: 'Size of the noise' }).fill('0')
  await expect(page.getByTestId('bench-noise')).toContainText('Perfect, and worthless')
  await page.getByRole('slider', { name: 'Size of the noise' }).fill('20')
  await expect(page.getByTestId('bench-noise')).toContainText('drowning')

  await expect(page.getByTestId('bench-fractions')).toContainText('That is the hidden period')
  await page.getByRole('slider', { name: /Which spike/ }).fill('6')
  await expect(page.getByTestId('bench-fractions')).toContainText('share a factor')

  await page.getByRole('slider', { name: 'Measurements of each kind' }).fill('12')
  await expect(page.getByTestId('bench-timing')).toContainText('hides nothing')
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
})

test('workbench: a challenge links straight to its experiment', async ({ page }) => {
  await page.goto('/arena/quantum-echo')
  await page.getByRole('link', { name: 'Try it on the Workbench' }).click()
  await expect(page.getByRole('heading', { name: 'Find a period with fractions' })).toBeInViewport()
})

test('arena: the filter and the next challenge', async ({ page }) => {
  await page.goto('/arena')
  await expect(page.getByRole('link', { name: 'Start with: Old Shift' })).toBeVisible()
  await page.getByRole('radio', { name: 'Quantum era' }).click()
  await expect(page.getByRole('link', { name: 'Start with: Almost Equations' })).toBeVisible()
  await expect(page.locator('.arena-record').filter({ hasText: 'Pocket RSA' })).toHaveCount(0)
})
