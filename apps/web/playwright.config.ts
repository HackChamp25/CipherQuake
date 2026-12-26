import { defineConfig, devices } from '@playwright/test'

// Set E2E_URL to test a deployed copy instead of the local build.
const live = process.env['E2E_URL']

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  // Firefox and WebKit are slower when several browsers share the machine.
  timeout: 60_000,
  workers: live ? 2 : process.env['CI'] ? 3 : 4,
  forbidOnly: Boolean(process.env['CI']),
  reporter: 'list',
  expect: { timeout: 15_000 },
  // Recording traces on every run made the suite several times slower. Use --trace on to debug.
  use: { baseURL: live ?? 'http://localhost:4173', actionTimeout: 8_000 },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  // Tests run against the production build: `pnpm build` first.
  ...(!live && { webServer: { command: 'npx vite preview --port 4173 --strictPort', port: 4173, reuseExistingServer: false } }),
})
