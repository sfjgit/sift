// File: ModifiedRow.tsx
// Path: src/features/workspace/ModifiedRow.tsx
//
// CASPA's quick "Modified:" chips above the roster (view_spoc_csr_dashboard.php, modQuick): All,
// Today, Yesterday, This week, This month, Last 30 days, or a Duration. The same filter as
// Filters → Modified Date, so the two always agree.

'use client';

import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

const day = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function ranges(): [label: string, from: string, to: string][] {
  const now = new Date();
  const back = (n: number) => day(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n));
  const today = day(now);
  return [
    ['All', '', ''],
    ['Today', today, today],
    ['Yesterday', back(1), back(1)],
    ['This week', back((now.getDay() + 6) % 7), today],
    ['This month', day(new Date(now.getFullYear(), now.getMonth(), 1)), today],
    ['Last 30 days', back(29), today],
  ];
}

export function ModifiedRow({
  from,
  to,
  onChange,
}: {
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
}) {
  const list = ranges();
  // on the 1st, or on a Monday, two chips mean the same dates: light only the first
  const hit = list.find(([, f, t]) => f === from && t === to)?.[0];
  const [asked, setAsked] = useState(false);
  const custom = asked || !hit;
  const chip = (on: boolean) =>
    cn(
      'h-7 rounded-full border px-3 text-xs font-medium whitespace-nowrap',
      on ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:bg-muted'
    );
  const setRange = (f: string, t: string) => (f && t && f > t ? onChange(t, f) : onChange(f, t));

  return (
    <div
      role="group"
      aria-label="Modified"
      className="flex flex-wrap items-center gap-1.5 text-[13px]"
    >
      <b className="mr-1">Modified:</b>
      {list.map(([label, f, t]) => (
        <button
          key={label}
          type="button"
          aria-pressed={hit === label}
          className={chip(hit === label)}
          onClick={() => {
            setAsked(false);
            onChange(f, t);
          }}
        >
          {label}
        </button>
      ))}
      <button
        type="button"
        aria-pressed={!hit}
        aria-expanded={custom}
        className={chip(!hit)}
        onClick={() => setAsked(a => !a)}
      >
        Duration ▾
      </button>
      {custom && (
        <span className="flex items-center gap-1.5">
          <Input
            type="date"
            value={from}
            onChange={e => setRange(e.target.value, to)}
            className="h-7 w-36 text-xs"
            aria-label="Modified from"
          />
          <span className="text-xs text-muted-foreground">to</span>
          <Input
            type="date"
            value={to}
            onChange={e => setRange(from, e.target.value)}
            className="h-7 w-36 text-xs"
            aria-label="Modified to"
          />
        </span>
      )}
    </div>
  );
}
