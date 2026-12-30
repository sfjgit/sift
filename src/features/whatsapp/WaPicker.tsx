'use client';
// The approved WhatsApp messages side by side, each drawn as it lands on the phone. Scroll left /
// right (arrows, wheel, or trackpad) and click one to pick it. Messages this contact already got
// are marked and can't be picked again (the server refuses them anyway: "Already sent this message").

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { Pill } from '@/components/common/badges';
import { fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { WaMessage } from '@/types/whatsapp';
import { WaPhone, buSl, type WaWho } from './WaPhone';

export function WaPicker({
  list,
  value,
  onChange,
  who,
  sent,
}: {
  list: WaMessage[];
  value: string | null;
  onChange: (id: string) => void;
  who?: WaWho | undefined;
  /** programme ids this contact already got */
  sent?: Set<string>;
}) {
  const row = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ left: false, right: false });
  const look = () => {
    const el = row.current;
    if (!el) return;
    setEdge({
      left: el.scrollLeft > 4,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    });
  };
  useEffect(() => {
    look();
    const el = row.current;
    if (!el) return;
    const ro = new ResizeObserver(look);
    ro.observe(el);
    return () => ro.disconnect();
  }, [list.length]);
  const page = (dir: 1 | -1) =>
    row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.85, behavior: 'smooth' });

  return (
    <div className="relative">
      <div
        ref={row}
        onScroll={look}
        role="radiogroup"
        aria-label="Approved WhatsApp messages"
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth px-1 pt-1 pb-3"
      >
        {list.map((m, i) => {
          const on = value === m.id;
          const done = sent?.has(m.id) ?? false;
          const line = buSl(m.bu, m.serviceLine);
          return (
            // a panel, not a <button>: the preview holds real links
            <div
              key={m.id}
              role="radio"
              aria-checked={on}
              aria-disabled={done}
              tabIndex={done ? -1 : 0}
              onClick={() => !done && onChange(m.id)}
              onKeyDown={e => {
                if (!done && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  onChange(m.id);
                }
              }}
              className={cn(
                'flex w-[290px] shrink-0 cursor-pointer snap-start flex-col gap-2 rounded-xl border bg-card p-2.5 text-left transition',
                'focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                on
                  ? 'border-primary ring-2 ring-primary/30'
                  : 'border-border hover:border-primary/40 hover:shadow-sm',
                done && 'cursor-not-allowed opacity-60'
              )}
            >
              <span className="flex items-start gap-2">
                <span
                  className={cn(
                    'mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border',
                    on
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-muted-foreground/40'
                  )}
                >
                  {on && <Check className="size-3" strokeWidth={3} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-[13px] leading-snug font-semibold">
                    {m.name}
                  </span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-muted-foreground">
                    {line && <span>{line}</span>}
                    <span>
                      {i + 1} of {list.length}
                    </span>
                    <span title="Sends left on the approved copies">
                      · {fmtNumber(m.room)} left
                    </span>
                  </span>
                </span>
                {done && (
                  <Pill tone="neutral" className="shrink-0 px-1.5 py-0 text-[10px]">
                    already sent
                  </Pill>
                )}
              </span>
              <WaPhone
                className="h-[400px]"
                body={m.template?.body ?? ''}
                imageUrl={m.imageUrl}
                headerType={m.template?.headerType}
                footer={m.template?.footer}
                buttons={m.template?.buttons}
                who={who}
              />
            </div>
          );
        })}
      </div>
      {edge.left && (
        <button
          type="button"
          aria-label="Earlier messages"
          onClick={() => page(-1)}
          className="absolute top-1/2 left-0 grid size-9 -translate-x-1/3 -translate-y-1/2 place-items-center rounded-full border bg-background shadow-md hover:bg-muted"
        >
          <ChevronLeft className="size-5" />
        </button>
      )}
      {edge.right && (
        <button
          type="button"
          aria-label="More messages"
          onClick={() => page(1)}
          className="absolute top-1/2 right-0 grid size-9 translate-x-1/3 -translate-y-1/2 place-items-center rounded-full border bg-background shadow-md hover:bg-muted"
        >
          <ChevronRight className="size-5" />
        </button>
      )}
    </div>
  );
}
