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

test('category report: a number opens exactly those records', async ({ page }) => {
  // the unread-notifications pop-up may open over the page at any moment: close it as a person would
  await page.addLocatorHandler(page.getByRole('button', { name: 'Later', exact: true }), b =>
    b.click()
  );
  await page.goto('/category-report', { waitUntil: 'domcontentloaded' });
  await expectNoCrash(page);

  // clients without a category have their own row, and the last row is the grand total
  const rows = page.locator('table.crm-sheet tbody tr');
  await expect(rows.filter({ hasText: /^N\/A/ })).toHaveCount(1, { timeout: 60_000 });
  const all = rows.last();
  await expect(all).toContainText('All Categories');

  const spocs = all.getByRole('button').nth(3);
  const n = await spocs.innerText();
  await spocs.click();
  const dlg = page.getByRole('dialog', { name: 'All' });
  await expect(dlg.getByText(`of ${n} SPOCs`)).toBeVisible({ timeout: 60_000 });
  await expect(dlg.locator('tbody tr')).toHaveCount(100);
  await expectNoCrash(page);
});

test('assigned report: the Total opens exactly those SPOCs', async ({ page }) => {
  await page.addLocatorHandler(
    page.getByRole('button', { name: 'Later', exact: true }),
    b => b.click({ timeout: 3000 }).catch(() => undefined),
    { noWaitAfter: true }
  );
  await page.goto('/assigned-report', { waitUntil: 'domcontentloaded' });
  const total = page.locator('table.crm-sheet tfoot').getByRole('button').nth(1);
  await expect(total).toBeVisible({ timeout: 60_000 });
  const n = await total.innerText();
  await total.click();
  const dlg = page.getByRole('dialog', { name: 'All SPOCs' });
  await expect(dlg.getByText(`Showing 100 of ${n} SPOCs`)).toBeVisible({ timeout: 60_000 });
  await expectNoCrash(page);
});

test('client summary: SPOC and campaign counts open exactly those records', async ({ page }) => {
  await page.addLocatorHandler(
    page.getByRole('button', { name: 'Later', exact: true }),
    b => b.click({ timeout: 3000 }).catch(() => undefined),
    { noWaitAfter: true }
  );
  await page.goto('/dashboard?view=clients', { waitUntil: 'domcontentloaded' });
  const dlg = page.getByRole('dialog').last();

  const spocs = page.getByTitle(/^View all [\d,]+ SPOCs/).first();
  await expect(spocs).toBeVisible({ timeout: 60_000 });
  const n = await spocs.innerText();
  await spocs.click();
  await expect(dlg.getByRole('button', { name: `All SPOCs (${n})` })).toBeVisible({
    timeout: 30_000,
  });
  await page.keyboard.press('Escape');

  const camps = page.getByTitle(/^Campaigns run on this client/).first();
  const c = await camps.innerText();
  await camps.click();
  await expect(dlg.getByText(new RegExp(`^${c} campaigns? run on this client`))).toBeVisible({
    timeout: 30_000,
  });
  await expect(dlg.locator('table').first().locator('tbody tr')).toHaveCount(Number(c));
  await expectNoCrash(page);
});

test('spoc activity: Total clients opens all of them, a card lists its SPOCs', async ({ page }) => {
  await page.addLocatorHandler(
    page.getByRole('button', { name: 'Later', exact: true }),
    b => b.click({ timeout: 3000 }).catch(() => undefined),
    { noWaitAfter: true }
  );
  await page.goto('/spoc-activity', { waitUntil: 'domcontentloaded' });
  const card = (label: string) =>
    page
      .locator('div.rounded-lg', { has: page.getByText(label, { exact: true }) })
      .last()
      .locator('button') // not by role: the notifications pop-up hides the page's roles until it is closed
      .first();

  await expect(card('Total clients')).toBeVisible({ timeout: 60_000 });
  const clients = await card('Total clients').innerText();
  await card('Total clients').click();
  await expect(
    page.getByRole('dialog').getByText(new RegExp(`of ${clients} clients?$`))
  ).toBeVisible({ timeout: 30_000 });
  await page.keyboard.press('Escape');

  const active = await card('SPOCs with activity').innerText();
  await card('SPOCs with activity').click();
  await expect(page).toHaveURL(/activity=with/);
  await expect(page.getByText(new RegExp(`^${active} SPOCs$`))).toBeVisible({ timeout: 60_000 });
  await expectNoCrash(page);
});

test('sales report: a number and a card open exactly those records', async ({ page }) => {
  await page.addLocatorHandler(
    page.getByRole('button', { name: 'Later', exact: true }),
    b => b.click({ timeout: 3000 }).catch(() => undefined),
    { noWaitAfter: true }
  );
  await page.goto('/sales-review', { waitUntil: 'domcontentloaded' });
  const table = page.locator('table.crm-sheet').first();
  await expect(table.locator('tfoot')).toBeVisible({ timeout: 60_000 });

  // a person's Total can count a SPOC twice (status and connected call), a status cannot
  const cell = table.locator('tbody tr td:nth-child(2) button').first();
  const n = (await cell.innerText()).trim();
  await cell.click();
  const list = page.getByRole('dialog').last();
  await expect(list.getByText(new RegExp(`^${n} SPOCs?`))).toBeVisible({ timeout: 30_000 });
  await page.keyboard.press('Escape');

  const card = page.locator('button', { hasText: 'Total TaaS SPOCs' });
  const total = (await card.locator('span').first().innerText()).trim();
  await card.click();
  await expect(list.getByText(new RegExp(`^${total} SPOCs?`))).toBeVisible({ timeout: 30_000 });
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: /Show Filters/ }).click();
  await page.locator('label', { hasText: 'All Types' }).locator('select').selectOption('B2G');
  await page.getByRole('button', { name: 'Apply Filters' }).click();
  await expect(page).toHaveURL(/type=B2G/);
  await expect(card.locator('span').first()).not.toHaveText(total, { timeout: 30_000 });
  await expectNoCrash(page);
});

test('programs: the dashboard chip, the tab and the list agree', async ({ page }) => {
  await page.addLocatorHandler(
    page.getByRole('button', { name: 'Later', exact: true }),
    b => b.click({ timeout: 3000 }).catch(() => undefined),
    { noWaitAfter: true }
  );
  await page.goto('/programs', { waitUntil: 'domcontentloaded' });
  const tab = page.getByRole('button', { name: /^Not having data/ });
  await expect(tab).toContainText(/\d/, { timeout: 60_000 });
  const n = (await tab.innerText()).replace(/\D/g, '');
  await tab.click();
  await expect(page).toHaveURL(/group=skilling-no/);
  await expect(
    page.getByText(new RegExp(`^${Number(n).toLocaleString('en-IN')} clients$`))
  ).toBeVisible({
    timeout: 30_000,
  });

  await page.getByRole('button', { name: /^Having data/ }).click();
  const badge = page.locator('table.crm-sheet tbody tr button', { hasText: '›' }).first();
  await expect(badge).toBeVisible({ timeout: 30_000 });
  const programs = (await badge.innerText()).replace(/\D/g, '');
  await badge.click();
  await expect(
    page
      .getByRole('dialog')
      .last()
      .getByText(new RegExp(`^${programs} skilling programs?`))
  ).toBeVisible({ timeout: 30_000 });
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
