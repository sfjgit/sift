// File: global.setup.ts
// Path: e2e/global.setup.ts
//
// Signs in once and saves the session, so every other test starts already signed in.
// It is also the first real assertion: if this fails, nothing else is worth reading.

import { expect, test as setup } from '@playwright/test';
import { STORAGE_STATE } from '../playwright.config';

const EMAIL = process.env.E2E_EMAIL ?? 'e2e.robot@sfjbs.test';
const PASSWORD = process.env.E2E_PASSWORD ?? '';

setup('sign in', async ({ page }) => {
  expect(
    PASSWORD,
    'E2E_PASSWORD is not set. Create the account with `cd ../sift-backend && npx tsx src/scripts/e2eUser.ts` and put the printed values in crm/.env.e2e'
  ).not.toBe('');

  await page.goto('/sign-in');
  await page.getByLabel('Work email').fill(EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();

  // landing anywhere that is not /sign-in means the session is real
  await expect(page).not.toHaveURL(/\/sign-in/, { timeout: 30_000 });
  await page.context().storageState({ path: STORAGE_STATE });
});
