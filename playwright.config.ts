import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4200',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  projects: [
    {name: 'desktop', testIgnore: /production\//, use: {...devices['Desktop Chrome']}},
    {name: 'mobile', testIgnore: /production\//, use: {...devices['iPhone 13'], defaultBrowserType: 'chromium'}},
    {
      name: 'production',
      testMatch: /production\/.*\.spec\.ts/,
      use: {...devices['Desktop Chrome'], baseURL: 'http://127.0.0.1:4300'}
    }
  ],
  webServer: [
    {
      command: 'npm start -- --port 4200',
      url: 'http://127.0.0.1:4200',
      reuseExistingServer: !process.env['CI'],
      timeout: 120000
    },
    {
      command: 'npm run start:production -- --port 4300',
      url: 'http://127.0.0.1:4300',
      reuseExistingServer: !process.env['CI'],
      timeout: 120000
    }
  ]
});