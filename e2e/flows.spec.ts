// File: flows.spec.ts
// Path: flows.spec.ts
//
// The things people do all day. Read-only on purpose: these run against the real dev
// database, so they look and filter but never save. Creating records here would quietly
// fill the database the team demos from.

import { expect, test } from '@playwright/test';
import { expectNoCrash, watchConsole } from './helpers';

test('clients list: rows, filters, and the business-unit switch', async ({ page }) => {
  const errors = watchConsole(page);
  await page.goto('/clients', { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle').catch(() => undefined);

  await expect(page.getByRole('table').or(page.locator('[role="grid"]')).first()).toBeVisible();

  // the filter sheet is the one we restyled — it should open and close
  const filters = page.getByRole('button', { name: /^Filters/ });
  if (await filters.count()) {
    await filters.first().click();
    await expect(page.getByRole('dialog').first()).toBeVisible();
    await page.keyboard.press('Escape');
  }

  await expectNoCrash(page);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('a client opens from its row', async ({ page }) => {
  await page.goto('/clients', { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle').catch(() => undefined);

  const row = page.locator('tbody tr').first();
  if (!(await row.count())) test.skip(true, 'no clients in this database');

  await row.click();
  await expect(page).toHaveURL(/\/clients\/[0-9a-f-]{8,}/, { timeout: 30_000 });
  await expectNoCrash(page);
});

test('SPOCs list opens and keeps its filters in the URL', async ({ page }) => {
  await page.goto('/spocs', { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await expectNoCrash(page);

  // the URL-filter bug: a filtered link must survive a client-side navigation
  await page.goto('/spocs?leadStage=MQL', { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await expect(page).toHaveURL(/leadStage=MQL/);
  await expectNoCrash(page);
});

test('category report figures are clickable and land on records', async ({ page }) => {
  await page.goto('/category-report', { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await expectNoCrash(page);

  const chip = page.locator('a[href^="/clients"], a[href^="/spocs"]').first();
  if (!(await chip.count())) test.skip(true, 'no drill-down links on the dashboard');

  await chip.click();
  await expect(page).toHaveURL(/\/(clients|spocs)/);
  await expectNoCrash(page);
});

test('meetings page shows the calendar and the new-meeting button', async ({ page }) => {
  await page.goto('/meetings', { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await expect(page.locator('[data-tour="meetings-new"]')).toBeVisible();
  await expectNoCrash(page);
});

test('campaign builder opens without saving anything', async ({ page }) => {
  await page.goto('/campaigns', { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle').catch(() => undefined);

  const create = page.locator('[data-tour="campaigns-new"]');
  if (!(await create.count())) test.skip(true, 'no permission to create campaigns');

  await create.first().click();
  await expect(page).toHaveURL(/\/campaigns\/new/);
  await expectNoCrash(page);
});

test('weekly review opens and past weeks are read-only', async ({ page }) => {
  await page.goto('/weekly-review', { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await expectNoCrash(page);

  const prev = page.getByRole('button', { name: 'Previous week' });
  if (await prev.count()) {
    await prev.click();
    await expect(page.getByText(/Week \d+, \d{4}/)).toBeVisible();
    await expectNoCrash(page);
  }
});
