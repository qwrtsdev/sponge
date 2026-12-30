import { defineConfig } from '@playwright/test'

/** Tests in a real browser: npm run test:browser. BROWSER names one that is installed; without it Playwright's own is used. */
export default defineConfig({
  testDir: 'tests/browser',
  timeout: 40_000,
  fullyParallel: true,
  workers: 3,
  // on GitHub a test that failed gets a second try. The list then calls it flaky
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: { baseURL: 'http://localhost:5175', viewport: { width: 1500, height: 900 }, colorScheme: 'dark', storageState: { cookies: [], origins: ['http://localhost:5175', 'http://localhost:5176'].map((origin) => ({ origin, localStorage: [{ name: 'sponge:general', value: '{"welcome":false,"codes":true}' }, { name: 'sponge:game-files', value: 'no' }] })) }, launchOptions: process.env.BROWSER ? { executablePath: process.env.BROWSER } : {} },
  webServer: [
    { command: 'npx vite --port 5175 --strictPort --bypass-lock', url: 'http://localhost:5175', reuseExistingServer: true },
    // the finished page, for what only exists there
    { command: 'npx vite build && npx vite preview --port 5176 --strictPort', url: 'http://localhost:5176' },
  ],
})
