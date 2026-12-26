import { test as base, expect } from '@playwright/test'

/** Fails any test that logs an error, throws, or talks to another server. */
export const test = base.extend<{ clean: undefined }>({
  clean: [
    async ({ page, baseURL }, use) => {
      const problems: string[] = []
      page.on('console', (m) => {
        // Firefox notes that a robot opened a public site and left without touching it.
        if (m.text().includes('classified as a bounce tracker')) return
        // Missing files are caught below. An unknown page address is meant to answer 404.
        if (m.text().includes('status of 404')) return
        if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`)
      })
      page.on('response', (r) => { if (r.status() >= 400 && !r.request().isNavigationRequest()) problems.push(`${r.status()}: ${r.url()}`) })
      page.on('pageerror', (e) => problems.push(`exception: ${e.message}`))
      page.on('request', (r) => { if (!r.url().startsWith(baseURL!) && !r.url().startsWith('blob:')) problems.push(`external request: ${r.url()}`) })
      await use(undefined)
      expect(problems).toEqual([])
    },
    { auto: true },
  ],
})
export { expect }
