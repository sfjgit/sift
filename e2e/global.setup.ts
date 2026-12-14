// File: global.setup.ts
// Path: e2e/global.setup.ts
//
// Signs in once and saves the session, so every other test starts already signed in.
// It is also the first real assertion: if this fails, nothing else is worth reading.
//
// It then marks the product tours as already seen. A brand-new account has seen none of
// them, so the welcome tour auto-starts 600ms after the first page settles and its
// full-screen overlay swallows every click — which is exactly what happened on the first
// run, and it looked like four unrelated failures. Tours are covered on purpose in
// tours.spec.ts rather than ambushing the rest of the suite.
//
// It also switches the assistant on. The AI is opt-in per person (preference defaults to
// OFF, so /ai/me reports reason "user_off"), which is correct product behaviour but means
// a fresh account sees no Ask row and no "Ask AI" button — the assistant tests would skip
// themselves and report green without testing anything.

import { expect, test as setup } from '@playwright/test';
import { BASE_URL, STORAGE_STATE } from '../playwright.config';

const EMAIL = process.env.E2E_EMAIL ?? 'e2e.robot@sfjbs.test';
const PASSWORD = process.env.E2E_PASSWORD ?? '';

/** ids from features/tour/tours/catalog.ts */
const TOUR_IDS = ['welcome', 'clients', 'client-detail', 'spocs', 'reports'];
const TOUR_STORAGE_KEY = 'crm-tours';
const API = process.env.E2E_API_URL ?? 'http://localhost:5005';

setup('sign in', async ({ page, request }) => {
  expect(
    PASSWORD,
    'E2E_PASSWORD is not set. Create the account with `cd ../sift-backend && npx tsx src/scripts/e2eUser.ts` and put the printed values in crm/.env.e2e'
  ).not.toBe('');

  await page.goto('/sign-in');
  await page.getByLabel('Work email').fill(EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();

  // landing anywhere that is not /sign-in means the session is real
  await expect(page).not.toHaveURL(/\/sign-in/, { timeout: 30_000 });

  // the store keys "seen" by user id, so we need the real one
  const cookies = await page.context().cookies();
  const cookieHeader = cookies.map(c => `${c.name}=${c.value}`).join('; ');
  const me = await request.get(`${API}/api/auth/me`, { headers: { cookie: cookieHeader } });
  expect(me.ok(), `GET /api/auth/me failed with ${me.status()}`).toBeTruthy();
  const userId: string = (await me.json()).data?.id;
  expect(userId, 'could not read the signed-in user id from /api/auth/me').toBeTruthy();

  await page.evaluate(
    ({ key, ids, uid }) => {
      const seen: Record<string, number> = {};
      for (const id of ids) seen[`${uid}:${id}`] = 99; // any version counts as seen
      // version must match TOUR_CONFIG.storageVersion, or zustand drops the whole thing
      localStorage.setItem(key, JSON.stringify({ state: { seen }, version: 1 }));
    },
    { key: TOUR_STORAGE_KEY, ids: TOUR_IDS, uid: userId }
  );

  // opt this account into the assistant, so the assistant specs actually run
  const pref = await request.put(`${API}/api/ai/me/preference`, {
    headers: { cookie: cookieHeader, 'content-type': 'application/json' },
    data: { mode: 'COMMAND' },
  });
  const aiOn = pref.ok();
  if (!aiOn) console.warn(`could not switch the assistant on (${pref.status()}); assistant specs will skip`);

  await page.context().storageState({ path: STORAGE_STATE });
  console.log(
    `signed in as ${EMAIL} (${userId}) on ${BASE_URL}; tours suppressed; assistant ${aiOn ? 'on' : 'OFF'}`
  );
});
