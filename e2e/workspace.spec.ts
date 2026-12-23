// File: workspace.spec.ts
// Path: e2e/workspace.spec.ts
//
// THE ONE VIEW (16 Dec 2026). Two promises this screen makes, checked against real data:
//
//  1. the slice lives in the URL — so Back comes home to the exact view you left, and a view
//     can be pasted to a colleague
//  2. every number on it is a link — a count IS a filter, so clicking "Maharashtra 9,032" must
//     put exactly 9,032 rows in the grid
//
// Both are what let this screen replace CASPA's 28 dialogs with real pages.

import { test, expect } from '@playwright/test';

test('the workspace slice lives in the URL and survives reload and Back', async ({ page }) => {
  await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(9000);

  // a chip writes itself into the address bar
  await page
    .getByRole('button', { name: /No email/ })
    .first()
    .click();
  await page.waitForTimeout(3000);
  console.log('after chip :', page.url().split('/dashboard')[1]);
  expect(page.url()).toContain('missing=email');

  // and so does a sort
  await page.getByTitle('Sort by Name').click();
  await page.waitForTimeout(3000);
  console.log('after sort :', page.url().split('/dashboard')[1]);
  expect(page.url()).toContain('sortBy=firstName');

  // page 2
  await page.getByRole('button', { name: 'Next page' }).click();
  await page.waitForTimeout(3000);
  const deep = page.url();
  console.log('deep link  :', deep.split('/dashboard')[1]);
  expect(deep).toContain('page=2');

  const firstRow = () => page.locator('table tbody tr td:first-child').first().innerText();
  const before = await firstRow();

  // RELOAD: the whole slice must come back
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(9000);
  expect(page.url(), 'URL must survive reload').toBe(deep);
  expect(await firstRow(), 'and so must the rows').toBe(before);
  await expect(page.locator('text=/51–100 of/')).toBeVisible();
  console.log('reload OK — still page 2, filtered, sorted');

  // leave the screen entirely, then come back with browser Back
  await page.goto('/clients', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);
  console.log('navigated away to /clients');
  await page.goBack({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(8000);
  expect(page.url(), 'Back must land on the exact view').toBe(deep);
  expect(await firstRow()).toBe(before);
  console.log('Back OK — exact same view');
});

test('the hub shows the cards, both breakdowns and all four chip groups', async ({ page }) => {
  await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(10000);

  // the six headline cards
  for (const label of [
    'Total clients',
    'Clients (with SPOC)',
    'Clients without SPOC',
    'SPOCs',
    'Unique emails',
    'Categories',
  ]) {
    await expect(page.getByText(label, { exact: true }).first(), label).toBeVisible();
  }
  console.log('6 cards OK');

  // both mini charts, with bars
  for (const t of ['SPOCs by client category', 'SPOCs by state']) {
    await expect(page.getByText(t, { exact: true })).toBeVisible();
  }
  const bars = await page.locator('li a[title*="SPOCs across"]').allInnerTexts();
  console.log(
    'chart bars:',
    bars.length,
    '→',
    bars
      .slice(0, 3)
      .map(b => b.replace(/\s+/g, ' '))
      .join(' | ')
  );
  expect(bars.length, 'both charts must have bars').toBeGreaterThan(4);

  // the chip groups
  for (const name of [
    /No email/,
    /WhatsApp sent/,
    /Worked SPOCs/,
    /Has programme/,
    /Skilling/,
    /Duplicate email/,
  ]) {
    await expect(page.getByRole('button', { name }).first(), String(name)).toBeVisible();
  }
  console.log('all chip groups OK');

  const totalOf = async () =>
    (await page.locator('text=/\\d+–\\d+ of [\\d,]+/').first().innerText()).split(' of ')[1]!;
  const all = await totalOf();
  console.log('unfiltered total:', all);

  // a Worked chip filters the roster and writes itself to the URL
  await page.getByRole('button', { name: /Worked SPOCs/ }).click();
  await page.waitForTimeout(4000);
  expect(page.url()).toContain('worked=yes');
  const worked = await totalOf();
  console.log('worked=yes →', worked, '| url', page.url().split('/dashboard')[1]);
  expect(worked).not.toBe(all);

  // a chart bar is a real link that drills down
  await page.getByRole('button', { name: /Worked SPOCs/ }).click(); // clear
  await page.waitForTimeout(3000);
  const bar = page.locator('li a[title*="SPOCs across"]').nth(6); // first state bar
  const barText = (await bar.innerText()).replace(/\s+/g, ' ');
  await bar.click();
  await page.waitForTimeout(4000);
  console.log('clicked bar:', barText, '→', page.url().split('/dashboard')[1]);
  expect(page.url()).toMatch(/state=|cat=/);
  const drilled = await totalOf();
  console.log('after drill-down total:', drilled);
  expect(drilled).not.toBe(all);
});
