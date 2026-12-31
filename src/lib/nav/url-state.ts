// File: url-state.ts
// Path: src/lib/nav/url-state.ts
//
// THE SCREEN'S STATE LIVES IN THE URL (16 Dec 2026).
//
// CASPA keeps its roster filters in page memory, so leaving the screen loses them. That single
// limitation is why that page grew 28 dialogs: a modal was the only way to look at something
// without losing your place. We go the other way — put the whole slice in the query string and
// three things fall out for free:
//
//   • Back returns you to exactly the view you left; browser history already does the work
//   • every count on screen becomes a link, because a count IS a filter (see hrefWith)
//   • a view can be pasted to a colleague and opens identically
//
// Filter changes REPLACE the history entry — tweaking twenty filters must not cost twenty Back
// presses. Navigating to another page PUSHES, so Back from there comes home.
//
// Only values that differ from their default are written, so the URL stays readable:
//   /workspace?view=clients&missing=email&page=3
// and a screen in its default state has a bare URL.

'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

/** what a URL can carry. The DEFAULT's type decides how the value is read back. */
export type UrlValue = string | number | boolean | string[] | null;

/** read one param back in the shape of its default */
const decode = (raw: string | null, dflt: UrlValue): UrlValue => {
  if (Array.isArray(dflt)) return raw ? raw.split(',').filter(Boolean) : [];
  if (typeof dflt === 'boolean') return raw === '1';
  if (typeof dflt === 'number') {
    const n = Number(raw);
    return raw !== null && raw !== '' && Number.isFinite(n) ? n : dflt;
  }
  return raw ?? dflt;
};

/** null = do not write this one (it is empty, false, or absent) */
const encode = (v: UrlValue): string | null => {
  if (Array.isArray(v)) return v.length ? v.join(',') : null;
  if (typeof v === 'boolean') return v ? '1' : null;
  if (v === null || v === '') return null;
  return String(v);
};

const same = (a: UrlValue, b: UrlValue): boolean =>
  Array.isArray(a) && Array.isArray(b)
    ? a.length === b.length && a.every((x, i) => x === b[i])
    : a === b;

export interface UrlState<T> {
  /** the current slice, defaults filled in */
  state: T;
  /** change part of the slice. `push` adds a history entry; default replaces it. */
  set: (patch: Partial<T>, opts?: { push?: boolean }) => void;
  /** the href this patch WOULD produce — this is what turns a count into a link */
  hrefWith: (patch: Partial<T>) => string;
  /** back to the default view */
  reset: () => void;
  /** the current full href, for handing to another page as "where I came from" */
  href: string;
}

/**
 * Keep `defaults` at module level (a stable reference). It is read once; later changes to the
 * object are ignored, which is what you want — a default that moves under you is a bug.
 */
export function useUrlState<T extends Record<string, UrlValue>>(defaults: T): UrlState<T> {
  const pathname = usePathname();
  const params = useSearchParams();
  const liveQs = params.toString();

  // A page can stay mounted while the address belongs to something else: the Dashboard under a
  // full-screen pop-up (/spocs/…, 26 Dec). It must not read that address as "all my filters were
  // cleared" (it re-queried everything and re-applied its defaults ONTO the pop-up's URL —
  // /spocs/…?desig=__priority__), so while away it keeps the slice it had and writes nothing.
  const [home] = useState(pathname);
  const away = pathname !== home;
  const [kept, setKept] = useState(liveQs);
  if (!away && kept !== liveQs) setKept(liveQs);
  const qs = away ? kept : liveQs;

  // frozen on first render: the defaults are read once, so a caller passing an inline object
  // cannot make the slice shift under the screen
  const [dflt] = useState(defaults);
  const [keys] = useState(() => Object.keys(defaults) as (keyof T & string)[]);

  const state = useMemo(() => {
    const read = new URLSearchParams(qs);
    const out = {} as T;
    for (const k of keys) out[k] = decode(read.get(k), dflt[k]!) as T[typeof k];
    return out;
  }, [qs, keys, dflt]);

  // Two quick clicks: the address changes a moment AFTER set(), so the second click would start from the old one and
  // drop the first. Until the address catches up, set() continues from what it asked for last.
  const asked = useRef<string[]>([]);
  useEffect(() => {
    const at = asked.current.indexOf(liveQs);
    // caught up, or somebody else moved the address (Back, a link): nothing is on its way any more
    if (away || at === -1 || at === asked.current.length - 1) asked.current = [];
  }, [liveQs, away]);

  /** build the query string this patch produces, dropping anything at its default */
  const build = useCallback(
    (patch: Partial<T>, from: string = qs) => {
      const next = new URLSearchParams(from);
      for (const k of Object.keys(patch) as (keyof T & string)[]) {
        const v = patch[k] as UrlValue;
        const enc = encode(v);
        if (enc === null || same(v, dflt[k]!)) next.delete(k);
        else next.set(k, enc);
      }
      const s = next.toString();
      return s ? `${home}?${s}` : home;
    },
    [qs, home, dflt]
  );

  const set = useCallback(
    (patch: Partial<T>, opts?: { push?: boolean }) => {
      if (away) return; // not our address right now
      const url = build(patch, asked.current.at(-1));
      const next = url.split('?')[1] ?? '';
      if (next !== qs || asked.current.length) asked.current.push(next);
      // The address itself, not the router: router.replace first asks the page server for the page again,
      // and the click only showed once that was back (31 Dec). Next keeps useSearchParams in step with both.
      if (opts?.push) window.history.pushState(null, '', url);
      else window.history.replaceState(null, '', url);
    },
    [build, away, qs]
  );

  const reset = useCallback(() => {
    if (away) return;
    asked.current = [];
    window.history.replaceState(null, '', home);
  }, [home, away]);

  return {
    state,
    set,
    hrefWith: build,
    reset,
    href: qs ? `${home}?${qs}` : home,
  };
}
