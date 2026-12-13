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

/** the app's own error boundary */
export const expectNoCrash = async (page: Page) => {
  await expect(page.getByText('Something went wrong on this page')).toHaveCount(0);
};

/** open the one box */
export const openBox = async (page: Page) => {
  await page.keyboard.press('ControlOrMeta+k');
  const box = page.getByPlaceholder(/Search, or ask me anything|Search clients, SPOCs/);
  await expect(box).toBeVisible();
  return box;
};
