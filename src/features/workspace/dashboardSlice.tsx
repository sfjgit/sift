// File: dashboardSlice.tsx
// Path: src/features/workspace/dashboardSlice.tsx
//
// A report that opens from the dashboard counts what the dashboard shows. The dashboard hands its whole address
// (WS_DEFAULTS) over, plus the table's own column filters (`hf`); these are the pieces every such screen needs.

'use client';

import { useMemo } from 'react';
import { useUrlState } from '@/lib/nav/url-state';
import { WS_DEFAULTS, spocParamsFromState } from './params';

export const SLICE_DEFAULTS = {
  ...WS_DEFAULTS,
  /** the dashboard table's own column filters, as a query string */
  hf: '',
  /** the report's own keys: how it is grouped, and a client name typed on it */
  group: '',
  cq: '',
};
type Slice = typeof SLICE_DEFAULTS;

/** dashboard state that filters nothing, or that has its own control on the report */
const NOT_A_FILTER = new Set([
  'owner', 'view', 'bu', 'sl', 'cols', 'sortBy', 'sortDir', 'limit', 'page', 'sel', 'desAll', 'group', 'cq',
  'clientName',
]); // prettier-ignore

/** the link the dashboard gives to a report */
export function reportHref(
  path: string,
  dashboardHref: string,
  headerFilters: Record<string, unknown>
): string {
  const qs = new URLSearchParams(dashboardHref.split('?')[1] ?? '');
  for (const k of ['view', 'cols', 'sortBy', 'sortDir', 'limit', 'sel']) qs.delete(k);
  const hf = new URLSearchParams(
    Object.entries(headerFilters).flatMap(([k, v]) => (v ? [[k, String(v)]] : []))
  ).toString();
  if (hf) qs.set('hf', hf);
  return `${path}?${qs}`;
}

export function useDashboardSlice() {
  const { state: u, set, href } = useUrlState(SLICE_DEFAULTS);
  const owner = u.owner || 'all';
  /** the SPOC list's own parameters for this slice, without paging or order */
  const spocParams = useMemo(() => {
    const p = spocParamsFromState(u, {
      owner,
      headerFilters: Object.fromEntries(new URLSearchParams(u.hf)),
    });
    for (const k of ['page', 'limit', 'sortBy', 'sortDir']) delete p[k];
    return p;
  }, [u, owner]);
  const active = (Object.keys(SLICE_DEFAULTS) as (keyof Slice)[]).filter(
    k => !NOT_A_FILTER.has(k) && JSON.stringify(u[k]) !== JSON.stringify(SLICE_DEFAULTS[k])
  );
  return {
    u,
    set,
    owner,
    spocParams,
    /** how many dashboard filters are on, and how to drop them */
    filters: active.length,
    clearFilters: () =>
      set(Object.fromEntries(active.map(k => [k, SLICE_DEFAULTS[k]])) as Partial<Slice>),
    /** back to the dashboard with this slice, changed by `patch` (null removes) */
    dashboardHref: (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(href.split('?')[1] ?? '');
      for (const k of ['group', 'cq', 'hf', 'page', 'view']) next.delete(k);
      next.set('owner', owner);
      for (const [k, v] of Object.entries(patch)) {
        if (v === null) next.delete(k);
        else next.set(k, v);
      }
      return `/dashboard?${next}`;
    },
  };
}

/** "3 dashboard filters on · Clear" */
export function SliceChip({ n, onClear }: { n: number; onClear: () => void }) {
  if (!n) return null;
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-violet-600/10 px-3 py-0.5 text-xs font-semibold text-violet-700 dark:text-violet-300">
      {n} dashboard filter{n === 1 ? '' : 's'} on
      <button type="button" className="underline" onClick={onClear}>
        Clear
      </button>
    </span>
  );
}
