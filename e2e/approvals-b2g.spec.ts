// File: approvals-b2g.spec.ts
// Path: e2e/approvals-b2g.spec.ts
//
// BG16–BG19 smoke: the e-mail approvals page has the B2G filter, and "Who approves" shows the
// B2G chain section (ticked on → its levels, creators and pass-over minutes). Read-only: never saves.

import { expect, test } from '@playwright/test';

test('approvals: B2G filter + B2G chain editor', async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => {
    if (m.type() === 'error' && !/\/api\/media\//.test(m.location().url)) errors.push(m.text());
  });
  // the unread-notifications pop-up may open over the page at any moment: close it as a person would
  await page.addLocatorHandler(page.getByRole('button', { name: 'Later', exact: true }), b =>
    b.click()
  );
  await page.goto('/campaign-approvals', { timeout: 150_000, waitUntil: 'domcontentloaded' });
  const bu = page.locator('select').filter({ hasText: 'All business units' });
  await expect(bu).toBeVisible({ timeout: 90_000 });
  await bu.selectOption('B2G');
  await expect(page).toHaveURL(/bu=B2G/);
  await page.getByRole('button', { name: /Who approves/ }).click();
  const dlg = page.getByRole('dialog', { name: 'Who approves' });
  const box = dlg.getByLabel('B2G campaigns have their own chain');
  await expect(box).toBeVisible({ timeout: 60_000 });
  if (!(await box.isChecked())) await box.check();
  await expect(dlg.getByText('Level 2 — manager')).toBeVisible();
  await expect(dlg.getByText('Who may start B2G campaigns')).toBeVisible();
  await dlg.getByRole('button', { name: 'Cancel' }).click();
  expect(errors).toEqual([]);
});
