import { test as base, expect } from '@playwright/test'

/** Fails any test that logs an error, throws, or talks to another server. */
export const test = base.extend<{ clean: undefined }>({
  clean: [
    async ({ page, baseURL }, use) => {
      const problems: string[] = []
      page.on('console', (m) => {
        // A real host answers an unknown page address with a 404, and the browser logs it.
        if (m.text().includes('status of 404') && m.location().url === page.url()) return
        if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`)
      })
      page.on('pageerror', (e) => problems.push(`exception: ${e.message}`))
      page.on('request', (r) => { if (!r.url().startsWith(baseURL!) && !r.url().startsWith('blob:')) problems.push(`external request: ${r.url()}`) })
      await use(undefined)
      expect(problems).toEqual([])
    },
    { auto: true },
  ],
})
export { expect }
