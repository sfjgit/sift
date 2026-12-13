// File: presentation.spec.ts
// Path: e2e/presentation.spec.ts
//
// Walk every slide. This deck crashed on the client-page slide for two days and nobody
// knew, because opening the page only ever showed slide 1 — the throw was four clicks in.
// A page test that loads the route would still have passed. So: click through all of them.

import { expect, test } from '@playwright/test';
import { expectNoCrash, watchConsole } from './helpers';

test('every slide renders, and every link on them is a real route', async ({ page }) => {
  const errors = watchConsole(page);
  await page.goto('/presentation', { waitUntil: 'domcontentloaded' });
  await expectNoCrash(page);

  // the bar prints "3 / 19"
  const counter = page.locator('text=/^\\d+ \\/ \\d+$/').first();
  await expect(counter).toBeVisible();
  const total = Number((await counter.innerText()).split('/')[1]!.trim());
  expect(total, 'the deck should have slides').toBeGreaterThan(5);

  const next = page.getByRole('button', { name: 'Next slide' });
  const seen: string[] = [];

  for (let i = 1; i <= total; i++) {
    await expect(counter).toHaveText(`${i} / ${total}`);
    await expectNoCrash(page);

    const heading = await page.locator('h1, h2').first().innerText();
    seen.push(`${i}. ${heading.replace(/\s+/g, ' ').trim()}`);

    // a dynamic href ("/clients/[id]") throws in the app router — the original bug
    for (const href of await page.locator('section a[href^="/"]').evaluateAll(as =>
      as.map(a => a.getAttribute('href') ?? '')
    )) {
      expect(href, `slide ${i} links to a dynamic route: ${href}`).not.toContain('[');
    }

    if (i < total) await next.click();
  }

  console.log(`\nslides walked:\n${seen.join('\n')}`);
  expect(errors, `console errors while walking the deck:\n${errors.join('\n')}`).toEqual([]);
});

test('a slide link opens a real page', async ({ page }) => {
  await page.goto('/presentation', { waitUntil: 'domcontentloaded' });
  const next = page.getByRole('button', { name: 'Next slide' });

  // walk to the first slide that offers an "Open …" button
  for (let i = 0; i < 8; i++) {
    const open = page.getByRole('link', { name: /^Open \// }).first();
    if (await open.count()) {
      const href = await open.getAttribute('href');
      await open.click();
      await expect(page).toHaveURL(new RegExp(`${href}$`));
      await expectNoCrash(page);
      return;
    }
    await next.click();
  }
  test.skip(true, 'no "Open" link found in the first slides');
});
