// File: SegmentTabs.tsx
// Path: src/features/workspace/SegmentTabs.tsx
//
// The dashboard's tab row: All · IT · Non-IT · … · SPSU · CPSU · Skilling, each with
// the SPOCs behind it. The clicked tab lights up at once; the screen behind it
// (address, numbers, rows) follows when it is drawn.

'use client';

import { useState } from 'react';
import { fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { isDepTab } from './segTabs';

export function SegmentTabs({
  value,
  tabs,
  onPick,
}: {
  value: string;
  tabs: { value: string; label: string; count?: number }[];
  onPick: (value: string) => void;
}) {
  // the click on its way: over as soon as the tab changes, whoever changed it (Back, a chip)
  const [going, setGoing] = useState<string | null>(null);
  const [was, setWas] = useState(value);
  if (was !== value) {
    setWas(value);
    setGoing(null);
  }
  const on = going ?? value;
  return (
    <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Segment">
      {tabs.map(t => {
        const empty = t.count === 0 && t.value !== '' && t.value !== value;
        return (
          <button
            key={t.value || 'all'}
            type="button"
            disabled={empty}
            onClick={() => {
              setGoing(t.value);
              // after the light is on screen: a tab whose rows are already here redraws all of them at once
              requestAnimationFrame(() => setTimeout(() => onPick(t.value)));
            }}
            data-active={on === t.value}
            title={
              empty
                ? `No SPOCs under ${t.label} with these filters`
                : isDepTab(t.value)
                  ? `B2G clients: Department Category ${t.label}`
                  : undefined
            }
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
              'hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
              'data-[active=true]:border-primary data-[active=true]:bg-primary data-[active=true]:text-primary-foreground',
              empty && 'cursor-not-allowed opacity-40 hover:bg-transparent'
            )}
          >
            {t.label}
            {t.count !== undefined && (
              <span className="tabular opacity-70">{fmtNumber(t.count)}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
