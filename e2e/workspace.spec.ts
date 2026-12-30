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

import { test, expect, type Page } from '@playwright/test';

// three full page loads on a dev server, each waiting for the figures to stand still
test.setTimeout(180_000);

/** open the dashboard and wait for its rows; the unread-notifications pop-up is put aside */
async function openDashboard(page: Page) {
  await page.addLocatorHandler(page.getByRole('button', { name: 'Later' }), b => b.click());
  await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
  await settled(page);
}

// by label, not role: an open pop-up hides the page behind it from role lookups
const roster = (page: Page) =>
  page.locator('table', { has: page.getByLabel('Sort or filter Name') });
/** the names on the first ten rows, in order */
async function topNames(page: Page) {
  const cells = roster(page).locator('tbody tr td:nth-child(2)');
  await expect(cells.nth(9)).toHaveText(/\S/);
  return (await cells.allInnerTexts()).slice(0, 10).map(t => t.split('\n')[0]!.trim());
}
const paging = (page: Page) => page.getByTitle(/^Rows shown/);

/** "50 of 597" / "51–100 of 597" → "597" */
async function totalOf(page: Page) {
  return (await paging(page).innerText()).trim().split(' of ')[1]!;
}

/** the default filters land a moment after the first rows, so wait until the total stands still */
async function settled(page: Page) {
  await expect(paging(page)).toHaveText(/ of [\d,]+/, { timeout: 45_000 });
  let last = '';
  let same = 0;
  await expect
    .poll(
      async () => {
        const now = `${page.url()} ${await paging(page).innerText()}`;
        same = now === last ? same + 1 : 0;
        last = now;
        return same;
      },
      { timeout: 45_000, intervals: [1000] }
    )
    .toBeGreaterThanOrEqual(3);
}

/** the list's own answer to a filter — until it lands the previous rows stay on screen */
const listAnswer = (page: Page, filter: RegExp) =>
  page.waitForResponse(r => /\/spocs\?/.test(r.url()) && filter.test(r.url()) && r.ok(), {
    timeout: 45_000,
  });

/** the chips sit inside the "Quick filters" pop-up */
async function openQuickFilters(page: Page) {
  await page.getByRole('button', { name: /^Quick filters/ }).click();
  await expect(page.getByRole('button', { name: /^No email/ })).toBeVisible();
}

test('the workspace slice lives in the URL and survives reload and Back', async ({ page }) => {
  await openDashboard(page);

  // a chip writes itself into the address bar
  await openQuickFilters(page);
  await page.getByRole('button', { name: /^No email/ }).click();
  await expect(page).toHaveURL(/missing=email/);
  await page.keyboard.press('Escape');
  await settled(page);

  // and so does a sort, from the column heading
  await page.getByRole('button', { name: 'Sort or filter Name' }).click();
  await page.getByRole('button', { name: 'A → Z' }).click();
  await expect(page).toHaveURL(/sortBy=firstName/);
  await page.keyboard.press('Escape');
  await settled(page);

  // page 2 (the list scrolls by default; "Pages" shows one page at a time)
  await paging(page).click();
  await page.getByTitle('One page at a time').click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page).toHaveURL(/page=2/);
  await settled(page);
  await expect(paging(page)).toHaveText(/51–\d+ of/);
  const deep = page.url();
  const before = await topNames(page);
  console.log('deep link  :', deep.split('/dashboard')[1], before.slice(0, 3));

  // RELOAD: the whole slice must come back
  await page.reload({ waitUntil: 'domcontentloaded' });
  await settled(page);
  expect(page.url(), 'URL must survive reload').toBe(deep);
  expect(await topNames(page), 'and so must the rows').toEqual(before);
  await expect(paging(page)).toHaveText(/51–\d+ of/);

  // leave the screen entirely, then come back with browser Back
  await page.goto('/clients', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);
  await page.goBack({ waitUntil: 'domcontentloaded' });
  await settled(page);
  expect(page.url(), 'Back must land on the exact view').toBe(deep);
  expect(await topNames(page)).toEqual(before);
});

test('the hub shows the cards, the breakdowns and all the chip groups', async ({ page }) => {
  await openDashboard(page);

  for (const label of [
    'Total clients',
    'Clients',
    'No SPOC',
    'SPOCs',
    'Unique emails',
    'Unique mobiles',
    'Assigned',
    'Called',
    'Categories',
  ]) {
    await expect(page.getByText(label, { exact: true }).first(), label).toBeVisible();
  }

  // the chip groups
  await openQuickFilters(page);
  for (const name of [
    /^No email/,
    /^WhatsApp sent/,
    /^Worked clients/,
    /^Worked SPOCs/,
    /^Has Skilling/,
    /^Has Placement/,
    /^Duplicate email/,
  ]) {
    await expect(page.getByRole('button', { name }).first(), String(name)).toBeVisible();
  }

  // a Worked chip filters the roster and writes itself to the URL
  const all = await totalOf(page);
  const answer = listAnswer(page, /worked=yes/);
  await page.getByRole('button', { name: /^Worked SPOCs/ }).click();
  await expect(page).toHaveURL(/worked=yes/);
  await answer;
  await settled(page);
  const worked = await totalOf(page);
  console.log('all', all, '| worked=yes', worked);
  expect(worked).not.toBe(all);

  await page.getByRole('button', { name: /^Worked SPOCs/, pressed: true }).click(); // clear
  await expect(page).not.toHaveURL(/worked=yes/);
  await page.keyboard.press('Escape');
  await settled(page);
  expect(await totalOf(page), 'clearing the chip brings the list back').toBe(all);

  // both breakdowns, with rows
  await page.getByRole('button', { name: 'Show charts & breakdowns' }).click();
  const numbers = page.getByTitle(/^SPOCs in this slice · /);
  const pickers = page.getByLabel('Choose breakdown');
  await expect(pickers).toHaveCount(2);
  await expect(pickers.nth(0)).toHaveValue('category');
  await expect(pickers.nth(1)).toHaveValue('state');
  await expect
    .poll(() => numbers.count(), { timeout: 45_000, message: 'both breakdowns must have rows' })
    .toBeGreaterThan(4);

  // a number is a real link: it opens exactly that many rows
  const states = page
    .locator('table', { has: page.getByRole('columnheader', { name: 'State', exact: true }) })
    .getByTitle(/^SPOCs in this slice · /);
  const number = states.first();
  await expect(number).toBeVisible({ timeout: 45_000 });
  const expected = (await number.innerText()).trim();
  console.log('clicked:', await number.getAttribute('title'), expected);
  const drilled = listAnswer(page, /state=/);
  await number.click();
  await expect(page).toHaveURL(/state=/);
  await drilled;
  await settled(page);
  expect(await totalOf(page), 'the list matches the number that was clicked').toBe(expected);
});
