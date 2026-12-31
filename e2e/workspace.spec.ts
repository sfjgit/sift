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

test("Filters, the Modified row and Choose columns work like CASPA's", async ({ page }) => {
  await page.addLocatorHandler(
    page.getByRole('button', { name: 'Later', exact: true }),
    async later => {
      await later.click({ timeout: 3000, noWaitAfter: true }).catch(() => {});
    },
    { noWaitAfter: true }
  );
  await openDashboard(page);
  const all = await totalOf(page);

  // the sheet: three groups; a list's count is the number of rows it leaves
  await page.getByRole('button', { name: /^Filters/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Filters', exact: true });
  for (const g of ['Client filters', 'Technographics filters', 'SPOC filters'])
    await expect(sheet.getByRole('region', { name: g })).toBeVisible();
  await sheet.getByRole('button', { name: 'Client Category', exact: true }).click();
  const first = page
    .locator('[data-slot=popover-content]')
    .getByRole('button')
    .filter({ has: page.locator('.tabular') })
    .first();
  await expect(first).toBeVisible({ timeout: 45_000 });
  const count = (await first.locator('.tabular').innerText()).trim();
  const answer = listAnswer(page, /clientCategoryId=/);
  await first.click();
  await answer;
  await page.keyboard.press('Escape');
  await expect(sheet.getByText('1 value selected')).toBeVisible();
  await sheet.getByRole('button', { name: 'Show results' }).click();
  await settled(page);
  expect(await totalOf(page), 'the list matches the count beside the category').toBe(count);

  await page.getByRole('button', { name: /^Filters/ }).click();
  await sheet.getByRole('button', { name: 'Clear filters' }).click();
  await expect(sheet.getByText('No filters selected')).toBeVisible();
  await sheet.getByRole('button', { name: 'Show results' }).click();
  await settled(page);
  await expect.poll(() => totalOf(page), { timeout: 45_000 }).toBe(all);

  // Modified: a chip narrows the list and All brings it back
  const modified = page.getByRole('group', { name: 'Modified', exact: true });
  const recent = listAnswer(page, /modFrom=/);
  await modified.getByRole('button', { name: 'Last 30 days' }).click();
  await recent;
  await expect(page).toHaveURL(/modFrom=\d{4}-\d\d-\d\d/);
  await expect(modified.getByRole('button', { name: 'Last 30 days' })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await modified.getByRole('button', { name: 'All', exact: true }).click();
  await expect(page).not.toHaveURL(/modFrom=/);

  // Choose columns: untick hides, Reset brings back
  const heading = page.getByRole('button', { name: 'Sort or filter Designation' });
  await expect(heading).toBeAttached();
  await page.getByRole('button', { name: 'Columns', exact: true }).first().click();
  const cols = page.getByRole('dialog', { name: 'Choose columns' });
  await cols.getByLabel('Designation', { exact: true }).uncheck();
  await expect(heading).toHaveCount(0);
  await cols.getByRole('button', { name: /Reset to default/ }).click();
  await cols.getByRole('button', { name: 'Done' }).click();
  await expect(heading).toBeAttached();
});

test('the client cards open their own lists, and the WhatsApp filter sits above the table', async ({
  page,
}) => {
  await page.addLocatorHandler(
    page.getByRole('button', { name: 'Later', exact: true }),
    async later => {
      await later.click({ timeout: 3000, noWaitAfter: true }).catch(() => {});
    },
    { noWaitAfter: true }
  );
  await page.goto('/dashboard?owner=all&seg=it', { waitUntil: 'domcontentloaded' });
  await settled(page);

  // the IT tab is on: each list must hold the card's own number, not the whole book's
  for (const [card, title] of [
    [/^Total clients/i, 'All Clients in Scope'],
    [/^No SPOC/i, 'Clients with No SPOC'],
  ] as const) {
    const button = page.getByRole('button', { name: card }).first();
    await expect(button.locator('.tabular')).toHaveText(/\d/, { timeout: 60_000 });
    const n = (await button.locator('.tabular').innerText()).trim();
    await button.click();
    const pop = page.getByRole('dialog', { name: title });
    await expect(pop.getByText(new RegExp(`^${n} clients`))).toBeVisible({ timeout: 45_000 });
    await expect(pop.locator('tbody tr')).toHaveCount(100);
    await page.keyboard.press('Escape');
    await expect(pop).toHaveCount(0);
  }

  await page.getByRole('button', { name: 'WhatsApp filter' }).click();
  const row = page.getByRole('group', { name: 'WhatsApp filter' });
  const answer = listAnswer(page, /waSt=read/);
  await row.getByLabel('Status').selectOption('read');
  await answer;
  await expect(row.getByText(/^SPOCs with a WhatsApp message read/)).toBeVisible();
  await expect(page.getByRole('button', { name: '📊 Full report' })).toBeVisible();
});

test("a row's pop-ups list what the row counted", async ({ page }) => {
  await page.addLocatorHandler(
    page.getByRole('button', { name: 'Later', exact: true }),
    async later => {
      await later.click({ timeout: 3000, noWaitAfter: true }).catch(() => {});
    },
    { noWaitAfter: true }
  );
  await page.goto('/dashboard?owner=all&waSt=sent', { waitUntil: 'domcontentloaded' });
  await settled(page);
  const pop = page.getByRole('dialog');

  // SPOC name → the history, on this dashboard's SPOCs; a number shows exactly that many events
  await page.getByTitle('Open the Client & SPOC history').first().click();
  await expect(pop.getByRole('heading', { name: /Client & SPOC history/ })).toBeVisible();
  const kpi = pop.getByRole('button', { name: /^WhatsApp messages: [1-9]/ });
  await expect(kpi).toBeVisible({ timeout: 45_000 });
  const n = (await kpi.getAttribute('aria-label'))!.split(': ')[1]!;
  await kpi.click();
  await expect(pop.getByText(`Showing only WhatsApp messages (${n})`)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(pop).toHaveCount(0);

  // Client Campaigns → as many campaigns as the cell says
  const heads = await roster(page).locator('thead tr:last-child th').allInnerTexts();
  const col = heads.findIndex(h => /^client campaigns/i.test(h.trim())) + 1;
  const cell = roster(page).locator(`tbody tr td:nth-child(${col}) button`).first();
  await cell.scrollIntoViewIfNeeded({ timeout: 45_000 });
  const camps = (await cell.innerText()).trim();
  await cell.click();
  await expect(pop.getByText(new RegExp(`^${camps} campaigns? run on this client`))).toBeVisible({
    timeout: 45_000,
  });
});
