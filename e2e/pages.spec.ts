// File: pages.spec.ts
// Path: e2e/pages.spec.ts
//
// Does every page actually open? This is the cheapest test in the suite and the one most
// likely to catch something real: the presentation deck crashed on slide 6 for days and
// nothing told us, because nothing ever opened it.
//
// A page "opens" when it renders without the app's error boundary and without a console
// error. Both matter — React swallows a thrown render into the boundary, so checking only
// for a visible crash misses the ones that fail quietly.

import { expect, test } from '@playwright/test';
import { expectNoCrash, watchConsole } from './helpers';

/** every page in the sidebar, plus the ones reached from a row */
const ROUTES = [
  '/presentation',
  '/dashboard',
  '/category-report',
  '/programs',
  '/assigned-report',
  '/clients',
  '/spocs',
  '/leads',
  '/call-priority',
  '/assignments',
  '/key-accounts',
  '/map',
  '/meetings',
  '/approvals',
  '/spoc-releases',
  '/outreach',
  '/campaigns',
  '/campaigns/new',
  '/weekly-review',
  '/pipeline-runs',
  '/reports',
  '/ai-canvas',
  '/org',
  '/docs',
  '/help',
  '/notifications',
  '/support',
  '/settings',
  '/admin/users',
  '/admin/roles',
  '/admin/org',
  '/admin/handovers',
  '/admin/auth-logs',
  '/admin/lookups',
  '/admin/integrations',
  '/admin/run-slots',
  '/admin/ai',
  '/admin/ai-usage',
  '/admin/data-map',
  '/admin/recycle-bin',
  '/admin/alerts',
];

test.describe('every page opens', () => {
  for (const route of ROUTES) {
    test(`${route}`, async ({ page }) => {
      const errors = watchConsole(page);
      const res = await page.goto(route, { waitUntil: 'domcontentloaded' });

      expect(res?.status(), `${route} returned HTTP ${res?.status()}`).toBeLessThan(400);
      await expect(page).not.toHaveURL(/\/sign-in/);
      await page.waitForLoadState('networkidle').catch(() => undefined);
      await expectNoCrash(page);
      expect(errors, `console errors on ${route}:\n${errors.join('\n')}`).toEqual([]);
    });
  }
});
