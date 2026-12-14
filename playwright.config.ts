// File: playwright.config.ts
// Path: playwright.config.ts
//
// Browser tests against a RUNNING app — they do not start one, because the dev server and
// the API are already up while you work and starting a second pair would fight for ports.
//   npm run dev            (web, :3000)   and the API on :5005
//   npx playwright test
//
// Sign-in happens once in global.setup.ts and the session is reused, so each test starts
// signed in instead of paying for a login.
//
// Credentials come from .env.e2e (gitignored). Create the account with:
//   cd ../sift-backend && npx tsx src/scripts/e2eUser.ts

import { defineConfig, devices } from '@playwright/test';
import { config as loadEnv } from 'dotenv';

loadEnv({ path: '.env.e2e' });

export const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
export const STORAGE_STATE = 'e2e/.auth/state.json';

export default defineConfig({
  testDir: './e2e',
  // the app talks to a real database: parallel tests would fight over the same records
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [['list'], ['html', { outputFolder: 'e2e/report', open: 'never' }]],
  timeout: 60_000,
  expect: { timeout: 15_000 },

  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },

  projects: [
    { name: 'setup', testMatch: /global\.setup\.ts/ },
    {
      name: 'chromium',
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], storageState: STORAGE_STATE },
    },
  ],
});
