import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 6,
  forbidOnly: Boolean(process.env['CI']),
  reporter: 'list',
  expect: { timeout: 15_000 },
  // Recording traces on every run made the suite several times slower. Use --trace on to debug.
  use: { baseURL: 'http://localhost:4173', actionTimeout: 8_000 },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  // Tests run against the production build: `pnpm build` first.
  webServer: { command: 'npx vite preview --port 4173 --strictPort', port: 4173, reuseExistingServer: false },
})
