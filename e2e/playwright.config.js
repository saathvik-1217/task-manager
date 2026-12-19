import { defineConfig, devices } from '@playwright/test'
import { API_URL, WEB_URL } from './support/env.js'

export default defineConfig({
  testDir: './tests',
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { trace: 'retain-on-failure' },
  projects: [
    { name: 'ui', testDir: './tests/ui', use: { ...devices['Desktop Chrome'], baseURL: WEB_URL } },
    { name: 'integration', testDir: './tests/integration', use: { ...devices['Desktop Chrome'], baseURL: WEB_URL } },
    { name: 'api', testDir: './tests/api', use: { baseURL: API_URL } },
  ],
  webServer: [
    {
      command: 'node support/start-backend.js',
      url: API_URL,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
    },
    {
      command: 'npm run dev -- --port 5174',
      cwd: '../frontend',
      url: WEB_URL,
      env: { VITE_API_URL: API_URL },
    },
  ],
})
