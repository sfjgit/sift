// File: CoverageBars.tsx
// Path: src/features/coverage/CoverageBars.tsx
//
// A breakdown as bars you can click. CASPA put "Click any number to see those records" on the
// screen and meant it — every figure opened the rows behind it. That is the half of a dashboard
// that makes it useful rather than decorative, so it is kept: a bar here opens the list already
// filtered to it.
//
// The headings these sit under are CASPA's words ("SPOCs by client category", "SPOCs by state",
// "SPOCs by designation") — see the note at the top of the dashboard page.

'use client';

import Link from 'next/link';
import { cn } from '@/lib/utils';
import type { CoverageBar } from '@/types/meetings';

export function CoverageBars({
  rows,
  loading,
  /** the SPOC-list filter a bar sets when you click it */
  filterKey,
  filterTo = '/spocs',
  tone = 'primary',
  empty = 'Nothing yet',
}: {
  rows: CoverageBar[];
  loading?: boolean;
  filterKey?: string;
  /** which list the bar opens — a client-level cut belongs on the clients list */
  filterTo?: '/clients' | '/spocs';
  tone?: 'primary' | 'info' | 'violet';
  empty?: string;
}) {
  if (loading)
    return (
      <div className="space-y-1.5 py-1" role="status" aria-label="Loading">
        {[0, 1, 2, 3].map(i => (
          <div key={i} className="h-5 animate-pulse rounded bg-muted" />
        ))}
      </div>
    );
  if (!rows.length) return <p className="py-3 text-[13px] text-muted-foreground">{empty}</p>;

  const max = Math.max(...rows.map(r => r.count), 1);
  const bar = {
    primary: 'bg-primary/70',
    info: 'bg-info/70',
    violet: 'bg-chart-1/70',
  }[tone];

  return (
    <ul className="space-y-1">
      {rows.map(r => {
        const pct = Math.round((r.count / max) * 100);
        const href =
          filterKey && r.key ? `${filterTo}?${filterKey}=${encodeURIComponent(r.key)}` : undefined;
        const body = (
          <>
            <span className="relative z-1 min-w-0 flex-1 truncate">{r.label}</span>
            <span className="relative z-1 shrink-0 font-semibold tabular">{r.count}</span>
            <span
              aria-hidden
              className={cn('absolute inset-y-0 left-0 rounded-sm opacity-30', bar)}
              style={{ width: `${pct}%` }}
            />
          </>
        );
        return (
          <li key={r.key || r.label}>
            {href ? (
              <Link
                href={href}
                className="relative flex items-center gap-2 overflow-hidden rounded-sm px-1.5 py-1 text-[13.5px] hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {body}
              </Link>
            ) : (
              <span className="relative flex items-center gap-2 overflow-hidden rounded-sm px-1.5 py-1 text-[13.5px]">
                {body}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
