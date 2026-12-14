// File: helpers.ts
// Path: e2e/helpers.ts
//
// Shared checks. Kept out of the spec files because Playwright refuses to let one spec
// import another — each spec has to stand alone.

import { expect, type ConsoleMessage, type Page } from '@playwright/test';

/** noise that says nothing about whether the page works */
const IGNORE = [
  /favicon/i,
  /Download the React DevTools/i,
  /\[Fast Refresh\]/i,
  /Each child in a list should have a unique "key"/i, // real, but not a broken page
  /ResizeObserver loop/i,
  /WebGL|THREE\.|GPU stall/i, // the 3D map warns on a headless GPU
  /Failed to load resource: the server responded with a status of 40[134]/i, // permissions
];

/**
 * Collects console errors for the life of the page. React turns a render throw into the
 * error boundary, so a page can look fine while something underneath is broken — checking
 * only for a visible crash misses exactly the failures worth catching.
 */
export const watchConsole = (page: Page) => {
  const errors: string[] = [];
  page.on('console', (m: ConsoleMessage) => {
    if (m.type() !== 'error') return;
    const text = m.text();
    if (IGNORE.some(re => re.test(text))) return;
    errors.push(text);
  });
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  return errors;
};

/**
 * The app's own error boundary. Matched on data-crash, not on the wording: a support
 * ticket can quote the crash text, and then every /support run fails for nothing.
 */
export const expectNoCrash = async (page: Page) => {
  await expect(page.locator('[data-crash="page"]')).toHaveCount(0);
};

/**
 * Open the one box.
 *
 * The shortcut is a window keydown listener registered by a client component, so it does
 * nothing until React has hydrated. Waiting for the trigger button first is what makes
 * this reliable -- pressing straight after domcontentloaded silently did nothing.
 */
export const openBox = async (page: Page) => {
  await page.getByRole('button', { name: /Search/i }).first().waitFor({ state: 'visible' });
  const box = page.getByPlaceholder(/Search, or ask me anything|Search clients, SPOCs/);
  await expect(async () => {
    if (!(await box.count())) await page.keyboard.press('ControlOrMeta+k');
    await expect(box).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 20_000 });
  return box;
};

/**
 * Is the assistant switched on for this account? Asked of the API, not the DOM.
 *
 * Deciding it from the DOM is a race: locator.count() does not auto-wait, so a check made
 * straight after typing always sees 0 and the test skips itself while reporting green.
 */
export const assistantOn = async (page: Page) => {
  const r = await page.evaluate(async () => {
    const res = await fetch('/api/proxy/api/ai/me', { credentials: 'include' });
    if (!res.ok) return null;
    return (await res.json())?.data?.active?.command ?? false;
  });
  return r === true;
};

/**
 * Reveal the auto-hiding top bar.
 *
 * On a desktop width the shell hides both bars and brings them back when the pointer
 * reaches the screen edge (useEdgeReveal: a 6px zone, after 130ms of hover intent). A test
 * never moves the mouse, so the bar sits at a negative y and nothing in it can be clicked
 * -- which looks like a missing button but is the shell working as designed.
 */
export const revealTopBar = async (page: Page) => {
  const header = page.locator('header').first();
  await expect(async () => {
    const box = await header.boundingBox();
    const x = Math.round((box?.width ?? 800) / 2);
    await page.mouse.move(x, 300);
    await page.mouse.move(x, 2); // into the 6px edge zone
    await page.mouse.move(x, 1);
    expect((await header.boundingBox())?.y ?? -1).toBeGreaterThanOrEqual(0);
  }).toPass({ timeout: 15_000 });
  return header;
};
