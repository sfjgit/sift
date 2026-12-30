// File: create-assign-file.spec.ts
// Path: e2e/create-assign-file.spec.ts
//
// S4.2 smoke: 📣 Campaigns → ✉️ Email → Create & Assign → Generic Template "Type the mails here" → 📎 Fill from a Word / PDF file
// fills the stages. Read-only: it never creates a campaign. E2E_DOCX = path of a campaign .docx.

import { expect, test } from '@playwright/test';

test('📎 Create & Assign fills the stages from a Word file', async ({ page }) => {
  test.skip(!process.env.E2E_DOCX, 'set E2E_DOCX');
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => {
    if (m.type() === 'error' && !/\/api\/media\//.test(m.location().url)) errors.push(m.text());
  });
  // the unread-notifications pop-up can open over the screen at any moment
  await page.addLocatorHandler(page.getByRole('button', { name: 'Later' }), b => b.click());
  await page.goto('/dashboard', { timeout: 150_000, waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Campaigns', exact: true }).click();
  await page.getByRole('menuitem', { name: 'All campaign panes' }).click();
  await page.getByRole('button', { name: '✉️ Email' }).click();
  await page.getByRole('button', { name: 'Create Campaign', exact: true }).click();
  await page
    .getByRole('combobox', { name: 'Generic Template' })
    .selectOption({ label: '✍️ Type the mails here, or fill from a Word / PDF file' });
  await page.locator('input[type=file][accept=".docx,.pdf"]').setInputFiles(process.env.E2E_DOCX!);
  await expect(page.getByText(/stages? read from the file/)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByPlaceholder('Subject').first()).toHaveValue(
    'Skilling partnership for {{client}}'
  );
  await expect(
    page.getByText('FU3 not found in the document: that follow-up will be skipped.')
  ).toBeVisible();
  expect(errors).toEqual([]);
});
