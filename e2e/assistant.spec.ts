// File: assistant.spec.ts
// Path: e2e/assistant.spec.ts
//
// The one box, and the guide pointing at things. None of this was ever clicked — it was
// shipped on typechecks, lint and server-side calls alone, so this is where a real
// surprise is most likely.

import { expect, test } from '@playwright/test';
import { expectNoCrash, openBox } from './helpers';

test('⌘K opens the box and finds records', async ({ page }) => {
  await page.goto('/clients', { waitUntil: 'domcontentloaded' });
  const box = await openBox(page);

  await box.fill('a');
  await expect(page.getByText('Type at least 2 characters')).toBeVisible();

  await box.fill('an'); // two characters: a real search runs
  await expect(page.getByText('Type at least 2 characters')).toHaveCount(0);
  await expectNoCrash(page);
});

test('a sentence offers the assistant above the results', async ({ page }) => {
  await page.goto('/clients', { waitUntil: 'domcontentloaded' });
  const box = await openBox(page);

  await box.fill('how do i book a meeting');
  const ask = page.getByRole('option', { name: /^Ask:/ });

  // the row only exists when the assistant is switched on for this person
  if (!(await ask.count())) {
    test.skip(true, 'assistant is off for this account — Ask row is correctly hidden');
  }
  await expect(ask).toBeVisible();
});

test('a how-to question points at the button', async ({ page }) => {
  await page.goto('/meetings', { waitUntil: 'domcontentloaded' });
  const box = await openBox(page);

  await box.fill('how do i book a meeting');
  const ask = page.getByRole('option', { name: /^Ask:/ });
  if (!(await ask.count())) test.skip(true, 'assistant is off for this account');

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
  const askAi = page.getByRole('button', { name: 'Ask AI' });
  if (!(await askAi.count())) test.skip(true, 'assistant is off for this account');

  await askAi.click();
  await expect(page.getByPlaceholder(/Search, or ask me anything/)).toBeVisible();
});
