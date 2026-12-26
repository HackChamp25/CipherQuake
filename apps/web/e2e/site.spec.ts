import { AxeBuilder } from '@axe-core/playwright'
import { pages } from '../src/routes.ts'
import { expect, test } from './fixtures.ts'

for (const { path, title } of pages) {
  test(`${path}: title, layout and accessibility`, async ({ page, request }) => {
    expect(await (await request.get(path)).text()).toContain('Content-Security-Policy')
    await page.goto(path)
    await expect(page).toHaveTitle(title)
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(await overflow()).toBeLessThanOrEqual(0)
    const size = page.viewportSize()!
    await page.setViewportSize({ width: 360, height: 740 })
    expect(await overflow(), 'fits a 360 px phone').toBeLessThanOrEqual(0)
    await page.setViewportSize(size)
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
  })
}

test('an exhibit with results open is still accessible and fits', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/museum/kyberslash')
  await page.getByRole('button', { name: 'Start timing' }).click()
  await expect(page.getByTestId('demo-verdict')).toBeVisible()
  // One at a time: a result opening above a button moves it, and a robot can click faster than that.
  for (let i = 0; i < 4; i++) {
    await page.locator('.test > .button').nth(i).click()
    await expect(page.locator('.outcome')).toHaveCount(i + 1)
  }
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
})

test('hub: the quake button runs a real attack, and all five stations are open', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.station').getByRole('link')).toHaveCount(5)
  await page.getByRole('button', { name: 'Trigger a quake' }).click()
  await expect(page.locator('.recorder-status')).toContainText('KyberSlash')
  await page.getByRole('link', { name: 'See how KyberSlash works' }).click()
  await expect(page).toHaveURL(/kyberslash/)
})

test('works with the keyboard alone', async ({ page, browserName }) => {
  // Playwright's WebKit does not move focus with Tab on every system, so there we place it ourselves.
  const tabs = browserName !== 'webkit'
  await page.goto('/museum/dead-check')
  const skip = page.getByRole('link', { name: 'Skip to content' })
  await expect(skip).toBeAttached() // Tab does nothing until the page is drawn.
  await (tabs ? page.keyboard.press('Tab') : skip.focus())
  await expect(skip).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).toBeFocused()
  await page.getByRole('radio', { name: 'Broken version' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('radio', { name: 'Correct version' })).toBeChecked()
  const start = page.getByRole('button', { name: 'Sign outside the rules' })
  await (tabs ? page.keyboard.press('Tab') : start.focus())
  await expect(start).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('demo-verdict')).toContainText('Both stations reject it', { timeout: 15_000 })
})

test('keeps working when storage is blocked', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Blocked', 'SecurityError') } })
  })
  await page.goto('/museum/bad-dice')
  await page.getByRole('button', { name: 'Guess the seed' }).click()
  await expect(page.getByTestId('demo-verdict')).toHaveClass(/verdict-quake/, { timeout: 15_000 })
  await page.getByRole('button', { name: 'Run test: Give it a faulty random source' }).click()
  await expect(page.getByText('Exhibit completed')).toBeVisible()
  await page.getByRole('link', { name: 'Back to all exhibits' }).click()
  await expect(page.getByText('1 of 5')).toBeVisible()
  await expect(page.getByText(/blocking storage/)).toBeVisible()
})

test('reduced motion: no scrolling paper, results still arrive', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/museum/tamper-check')
  await expect(page.getByRole('button', { name: 'Pause needle' })).toHaveCount(0)
  const frame = () => page.locator('.recorder canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL())
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(300)
  const before = await frame()
  await page.waitForTimeout(500)
  expect(await frame()).toBe(before)
  await page.getByRole('button', { name: 'Send doctored ciphertexts' }).click()
  await expect(page.getByTestId('demo-verdict')).toBeVisible()
  expect(await frame()).not.toBe(before)
})

test('the needle can be paused', async ({ page }) => {
  await page.goto('/museum')
  await page.getByRole('button', { name: 'Pause needle' }).click()
  const frame = () => page.locator('.recorder canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL())
  const before = await frame()
  await page.waitForTimeout(400)
  expect(await frame()).toBe(before)
  await expect(page.getByRole('button', { name: 'Resume needle' })).toBeVisible()
})

test('unknown addresses get a helpful page', async ({ page }) => {
  await page.goto('/museum/nonsense')
  await expect(page.getByRole('heading', { name: 'No station at this address' })).toBeVisible()
})
