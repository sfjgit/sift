// File: whatsapp-suite.spec.ts
// Path: e2e/whatsapp-suite.spec.ts
//
// Quick smoke of the 📣 Campaigns hub's 💬 WhatsApp tabs (CASPA WhatsApp suite G): opens each tab, clicks the
// main controls once, fails on any console error. Read-only: it never schedules, approves or sends.

import { expect, test, type Page } from '@playwright/test';

const SHOTS = process.env.E2E_SHOTS ?? 'e2e/report/shots';

function watchConsole(page: Page) {
  const errors: string[] = [];
  page.on('console', m => {
    // a message's header image hosted outside sift (the WhatsApp app's media) may be gone: data, not a sift error
    if (m.type() === 'error' && !/\/api\/media\//.test(m.location().url)) errors.push(m.text());
  });
  page.on('pageerror', e => errors.push(String(e)));
  return errors;
}

test('💬 WhatsApp tabs: status, create, approvals, history', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = watchConsole(page);
  // the unread-notifications pop-up opens on its own and covers the screen
  await page.addLocatorHandler(page.getByRole('button', { name: 'Later' }), b => b.click());
  await page.goto('/dashboard', { timeout: 150_000, waitUntil: 'domcontentloaded' });
  // the dashboard's green WhatsApp button opens the hub on 💬 WhatsApp
  await page
    .getByRole('button', { name: 'WhatsApp', exact: true })
    .first()
    .click({ timeout: 60_000 });

  // G1 WhatsApp Status: stage chips with numbers, a list behind a chip
  const replied = page.getByRole('button', { name: /^Replied\s*[\d,]+/ });
  await expect(replied).toBeVisible({ timeout: 60_000 });
  await replied.click();
  await expect(page.locator('table.crm-sheet tbody tr').first()).toBeVisible();
  await expect(page.getByText(/Replied SPOCs:/)).toBeVisible({ timeout: 60_000 });
  await page.screenshot({ path: `${SHOTS}/g1-status.png` });

  // G1 → G2: "Create a campaign for these" opens WA Create Campaign on that stage
  await page.getByRole('button', { name: '📣 Create a campaign for these' }).click();
  await expect(page.getByText('Contact Stage')).toBeVisible();
  const msg = page.locator('select').filter({ hasText: 'Choose the message…' });
  await expect(msg).toBeVisible({ timeout: 30_000 });
  const first = await msg.locator('option').nth(1).getAttribute('value');
  await msg.selectOption(first!);
  await page.getByRole('button', { name: '👁 Preview message' }).click();
  await expect(page.getByText('as it arrives on WhatsApp')).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/g2-preview.png` });
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'All shown' }).click();
  await expect(page.getByText(/^Selected\s*\d/)).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/g2-create.png` });

  // G3 WA Templates: a card's "✓ Use for campaign" opens Create with that message chosen
  await page.getByRole('button', { name: 'WA Templates' }).click();
  await expect(page.getByText(/message.? the admin switched on/)).toBeVisible({ timeout: 30_000 });
  await page.screenshot({ path: `${SHOTS}/g3-templates.png` });
  await page.getByRole('button', { name: '✓ Use for campaign' }).first().click();
  await expect(page.getByRole('button', { name: '👁 Preview message' })).toBeEnabled();

  // G5 WhatsApp Report: the cards, the Replied card filters the list
  await page.getByRole('button', { name: 'WhatsApp Report', exact: true }).click();
  await expect(page.getByText(/^Messages \(\d/)).toBeVisible({ timeout: 60_000 });
  await page.getByRole('button', { name: /Replied\s*[\d,]+.*of delivered/ }).click();
  await expect(page.getByText('No WhatsApp messages match these filters')).toBeHidden();
  await page.screenshot({ path: `${SHOTS}/g5-report.png` });

  // G4 WhatsApp Approvals and G6 📜 History
  await page.getByRole('button', { name: /^WhatsApp Approvals/ }).click();
  await expect(page.getByText(/WhatsApp campaign\(s\)/)).toBeVisible({ timeout: 30_000 });
  await page.screenshot({ path: `${SHOTS}/g4-approvals.png` });
  await page.getByRole('button', { name: 'WA Create Campaign', exact: true }).click();
  await page.getByRole('button', { name: '📜 History' }).click();
  await expect(page.getByRole('heading', { name: '📜 My WhatsApp campaigns' })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/g6-history.png` });

  expect(errors, errors.join('\n')).toEqual([]);
});
