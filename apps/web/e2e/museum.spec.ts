import { bugs } from '@cipherquake/bug-library'
import { expect, test } from './fixtures.ts'

for (const bug of bugs) {
  test(`complete exhibit: ${bug.title}`, async ({ page }) => {
    await page.goto(`/museum/${bug.id}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(bug.title)
    await expect(page.getByText('Toy parameters: not real security')).toBeVisible()

    // The code: switch explanation
    await expect(page.getByText(bug.code.simple)).toBeVisible()
    await page.getByRole('radio', { name: 'Explain technically' }).click()
    await expect(page.getByText(bug.code.technical)).toBeVisible()

    // Break it: the broken version falls, the correct one holds
    const verdict = page.getByTestId('demo-verdict')
    const run = page.getByRole('button', { name: bug.demo.runLabel })
    await run.click()
    await expect(verdict).toHaveClass(/verdict-quake/, { timeout: 20_000 })
    await expect(page.locator('.recorder-status')).toContainText('Quake')
    await page.getByRole('radio', { name: 'Correct version' }).click()
    await run.click()
    await expect(verdict).toHaveClass(/verdict-calm/, { timeout: 20_000 })
    await expect(page.locator('.recorder-status')).toContainText('Calm')

    // Catch it: every test behaves as labelled
    for (const t of bug.tests) {
      await page.getByRole('button', { name: `Run test: ${t.name}` }).click()
      const outcome = page.getByTestId(`outcome-${t.id}`)
      await expect(outcome).toContainText(t.detects ? 'Bug caught' : 'Bug missed')
      await expect(outcome).toContainText('Correct code: test passes')
    }
    await expect(page.getByText('Exhibit completed')).toBeVisible()

    // The lesson, and progress that survives a reload
    await expect(page.getByText(bug.takeaway)).toBeVisible()
    await page.goto('/museum')
    await expect(page.getByRole('link', { name: new RegExp(bug.title) })).toContainText('Completed')
    await expect(page.getByText(`1 of ${bugs.length}`)).toBeVisible()
  })
}

test('all exhibits in one visit', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/museum')
  await page.getByRole('link', { name: new RegExp(bugs[0]!.title) }).click()
  for (const [i, bug] of bugs.entries()) {
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(bug.title)
    await page.getByRole('button', { name: bug.demo.runLabel }).click()
    await expect(page.getByTestId('demo-verdict')).toHaveClass(/verdict-quake/)
    await page.getByRole('button', { name: `Run test: ${bug.tests.find((t) => t.detects)!.name}` }).click()
    await expect(page.getByText('Exhibit completed')).toBeVisible()
    if (i < bugs.length - 1) await page.getByRole('link', { name: /^Next exhibit/ }).click()
  }
  await page.getByRole('link', { name: 'Back to all exhibits' }).click()
  await expect(page.getByText(`${bugs.length} of ${bugs.length}`)).toBeVisible()
  await page.getByRole('button', { name: 'Clear progress' }).click()
  await expect(page.getByText(`0 of ${bugs.length}`)).toBeVisible()
})
