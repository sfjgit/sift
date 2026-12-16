// File: context.ts
// Path: src/lib/nav/context.ts
//
// "WHERE I CAME FROM, AND WHAT I HAD SELECTED" (16 Dec 2026).
//
// The workspace is the hub; the real work happens on full pages. Going to one must not feel like
// leaving: you land with your selection already loaded, do the job end to end, and come back to
// the exact view you left. CASPA solved this with dialogs. A dialog is a small page that cannot
// grow — which is why theirs has 28 of them and none can do the whole job.
//
// One short key in the URL carries both halves of the hand-off:
//
//   workspace            → pushContext({ label, href, ids }) → "k7f2"
//   /campaigns/new?ctx=k7f2
//     • readContext("k7f2").ids  → the 10 SPOCs are already in the basket
//     • readContext("k7f2").href → the Back bar knows exactly where home is
//
// The record lives in sessionStorage, not the URL, because ten ids do not belong in a query
// string. sessionStorage is per-tab and survives navigation and Back, which is exactly the
// lifetime a hand-off needs. Records older than a working day are swept on write.

'use client';

import { useMemo } from 'react';
import { useSearchParams } from 'next/navigation';

export interface NavContext {
  /** what the Back bar reads: "SPOCs · page 3 · 10 selected" */
  label: string;
  /** the full href to return to, query string and all */
  href: string;
  /** the records carried over, if the action was taken on a selection */
  ids: string[];
  /** written at — used to sweep stale records */
  at: number;
}

const PREFIX = 'sift-ctx-';
const MAX_AGE = 12 * 60 * 60 * 1000; // a working day
const ok = () => typeof window !== 'undefined' && !!window.sessionStorage;

/** drop records from previous sessions so storage cannot grow without bound */
const sweep = () => {
  const now = Date.now();
  for (const k of Object.keys(sessionStorage)) {
    if (!k.startsWith(PREFIX)) continue;
    try {
      const rec = JSON.parse(sessionStorage.getItem(k) ?? '{}') as Partial<NavContext>;
      if (!rec.at || now - rec.at > MAX_AGE) sessionStorage.removeItem(k);
    } catch {
      sessionStorage.removeItem(k);
    }
  }
};

/** stash where we are and what is selected; returns the key to put in the next page's URL */
export function pushContext(ctx: Omit<NavContext, 'at'>): string {
  if (!ok()) return '';
  try {
    sweep();
    const key = Math.random().toString(36).slice(2, 8);
    sessionStorage.setItem(PREFIX + key, JSON.stringify({ ...ctx, at: Date.now() }));
    return key;
  } catch {
    return ''; // private mode / quota — the page still works, it just has no Back bar
  }
}

export function readContext(key: string | null | undefined): NavContext | null {
  if (!ok() || !key) return null;
  try {
    const raw = sessionStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const rec = JSON.parse(raw) as NavContext;
    return rec.href ? rec : null;
  } catch {
    return null;
  }
}

/** the context behind the current page's `?ctx=`, if any */
export function useNavContext(): NavContext | null {
  const key = useSearchParams().get('ctx');
  return useMemo(() => readContext(key), [key]);
}

/**
 * Build the href that hands `ids` to another page and tells it how to get home.
 * `to` may already carry its own query string.
 */
export function linkWithContext(
  to: string,
  from: Omit<NavContext, 'at'>
): string {
  const key = pushContext(from);
  if (!key) return to;
  return `${to}${to.includes('?') ? '&' : '?'}ctx=${key}`;
}

// ── the selection basket ────────────────────────────────────────────────────
//
// Ticking rows is work, and work should survive paging, a hand-off to another page, and Back.
// The ids alone are not enough: a bulk dialog wants to say "reassign Priya and 11 others", and
// after a Back we no longer have those rows on screen. So the basket keeps the few fields the
// bulk actions need, and only its short key rides in the URL.

export interface BasketRow {
  id: string;
  firstName: string | null;
  lastName: string | null;
  handler: { id: string; firstName: string | null; lastName: string | null } | null;
}

const newKey = () => Math.random().toString(36).slice(2, 8);

/** write (or overwrite) a basket; pass the previous key to keep the URL steady while ticking */
export function saveSelection(rows: BasketRow[], key?: string): string {
  if (!ok()) return key ?? '';
  const k = key || newKey();
  try {
    sessionStorage.setItem(PREFIX + k, JSON.stringify({ rows, at: Date.now() }));
  } catch {
    /* private mode / quota: selection still works for this page, it just will not survive Back */
  }
  return k;
}

export function loadSelection(key: string | null | undefined): BasketRow[] {
  if (!ok() || !key) return [];
  try {
    const raw = sessionStorage.getItem(PREFIX + key);
    if (!raw) return [];
    const rec = JSON.parse(raw) as { rows?: BasketRow[] };
    return Array.isArray(rec.rows) ? rec.rows.filter(r => r && typeof r.id === 'string') : [];
  } catch {
    return [];
  }
}

export function dropSelection(key: string | null | undefined) {
  if (ok() && key) sessionStorage.removeItem(PREFIX + key);
}
