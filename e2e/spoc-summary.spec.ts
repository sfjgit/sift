// File: spoc-summary.spec.ts
// Path: e2e/spoc-summary.spec.ts
//
// SL1 / SL2 smoke: the one-view shows the Assigned clients + Call status cards, and
// 📊 SPOC Summary opens the per-designation table, switches to Role, and has a total row. Read-only.

import { expect, test } from '@playwright/test';

test('📊 SPOC Summary + assignment / call-status cards', async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => {
    if (m.type() === 'error' && !/\/api\/media\//.test(m.location().url)) errors.push(m.text());
  });
  await page.goto('/workspace', { timeout: 150_000, waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Assigned clients', { exact: true })).toBeVisible({
    timeout: 90_000,
  });
  await expect(page.getByText('Call status set', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /SPOC Summary/ }).click();
  const dlg = page.getByRole('dialog');
  await expect(dlg.getByRole('columnheader', { name: 'Designation' })).toBeVisible({
    timeout: 90_000,
  });
  await expect(dlg.locator('tbody tr').first()).toBeVisible({ timeout: 60_000 });
  await expect(dlg.locator('tfoot')).toContainText('Total');
  await dlg.getByRole('radio', { name: 'Role' }).click();
  await expect(dlg.getByRole('columnheader', { name: 'Role' })).toBeVisible({ timeout: 90_000 });
  await expect(dlg.locator('tbody tr').first()).toBeVisible({ timeout: 60_000 });
  expect(errors).toEqual([]);
});
