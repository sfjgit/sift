// File: assistant.spec.ts
// Path: e2e/assistant.spec.ts
//
// The one box, and the guide pointing at things. None of this was ever clicked — it was
// shipped on typechecks, lint and server-side calls alone, so this is where a real
// surprise is most likely.

import { expect, test } from '@playwright/test';
import { assistantOn, expectNoCrash, openBox, revealTopBar } from './helpers';

test('⌘K opens the box, and one character does not hit the server', async ({ page }) => {
  // The palette always matches pages and quick actions locally, so "no results" is not the
  // thing to assert on. The contract that matters is the 2-character gate: typing a single
  // letter must not send a search request, or every keystroke becomes a query.
  const searches: string[] = [];
  page.on('request', r => {
    if (/\/search\b/.test(r.url())) searches.push(r.url());
  });

  await page.goto('/clients', { waitUntil: 'domcontentloaded' });
  const box = await openBox(page);

  await box.fill('a');
  await expect(page.getByRole('option', { name: 'Assignments' })).toBeVisible(); // local match
  await page.waitForTimeout(600); // longer than the 200ms debounce
  expect(searches, 'one character must not trigger a search').toHaveLength(0);

  await box.fill('an'); // two characters: a real search runs
  await expect(async () => expect(searches.length).toBeGreaterThan(0)).toPass({ timeout: 10_000 });
  await expectNoCrash(page);
});

test('a sentence offers the assistant above the results', async ({ page }) => {
  await page.goto('/clients', { waitUntil: 'domcontentloaded' });
  // asked of the API before anything is typed, so the skip is a fact and not a race
  test.skip(!(await assistantOn(page)), 'assistant is off for this account');

  const box = await openBox(page);
  await box.fill('how do i book a meeting');
  await expect(page.getByRole('option', { name: /^Ask:/ })).toBeVisible();
});

test('a how-to question points at the button', async ({ page }) => {
  await page.goto('/meetings', { waitUntil: 'domcontentloaded' });
  test.skip(!(await assistantOn(page)), 'assistant is off for this account');

  const box = await openBox(page);
  await box.fill('how do i book a meeting');
  const ask = page.getByRole('option', { name: /^Ask:/ });
  await expect(ask).toBeVisible();

  await ask.click();

  // driver.js puts the bubble up; the spotlight lands on the New meeting button
  const bubble = page.locator('.driver-popover');
  await expect(bubble).toBeVisible({ timeout: 40_000 });
  await expect(page.locator('[data-tour="meetings-new"].driver-active-element')).toBeVisible();
  await expectNoCrash(page);
});

test('the top bar has one box, not two', async ({ page }) => {
  await page.goto('/clients', { waitUntil: 'domcontentloaded' });

  // "Ask AI" must open the SAME palette, not a second panel
  test.skip(!(await assistantOn(page)), 'assistant is off for this account');

  // the top bar auto-hides until the pointer reaches the top edge
  await revealTopBar(page);
  const askAi = page.getByRole('button', { name: 'Ask AI' });
  await expect(askAi).toBeVisible();
  await askAi.click();

  // the same palette, and only one text box in it
  const box = page.getByPlaceholder(/Search, or ask me anything|Search clients, SPOCs/);
  await expect(box).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(1);

  // the placeholder only offers the assistant once there is something to ask with
  await expect(box).toHaveAttribute('placeholder', /Search clients, SPOCs/);
  await box.fill('how do i book a meeting');
  await expect(box).toHaveAttribute('placeholder', /Search, or ask me anything/);
});
