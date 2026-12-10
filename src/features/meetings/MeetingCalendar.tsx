// File: MeetingCalendar.tsx
// Path: src/features/meetings/MeetingCalendar.tsx
//
// A month of meetings. Written with date-fns (already a dependency) rather than a calendar
// library, because all this has to do is lay out a month grid and put chips in the right cell.
// Clicking a day filters the list below it; clicking a chip opens the meeting.

'use client';

import { useMemo } from 'react';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { MeetingListItem } from '@/types/meetings';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** the month a calendar is showing, as the range the list query wants */
export function monthRange(month: Date) {
  return {
    from: startOfWeek(startOfMonth(month), { weekStartsOn: 1 }).toISOString(),
    to: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }).toISOString(),
  };
}

export function MeetingCalendar({
  month,
  onMonthChange,
  meetings,
  selected,
  onSelect,
  onOpen,
  loading,
}: {
  month: Date;
  onMonthChange: (d: Date) => void;
  meetings: MeetingListItem[];
  selected: Date | null;
  onSelect: (d: Date | null) => void;
  onOpen: (m: MeetingListItem) => void;
  loading?: boolean;
}) {
  const days = useMemo(
    () =>
      eachDayOfInterval({
        start: startOfWeek(startOfMonth(month), { weekStartsOn: 1 }),
        end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }),
      }),
    [month]
  );

  // one pass: meetings bucketed by the day they fall on
  const byDay = useMemo(() => {
    const map = new Map<string, MeetingListItem[]>();
    for (const m of meetings) {
      if (!m.dueAt) continue;
      const key = format(new Date(m.dueAt), 'yyyy-MM-dd');
      map.set(key, [...(map.get(key) ?? []), m]);
    }
    for (const list of map.values())
      list.sort((a, b) => (a.dueAt ?? '').localeCompare(b.dueAt ?? ''));
    return map;
  }, [meetings]);

  return (
    <div className="crm-box overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
        <div className="flex items-center gap-1">
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Previous month"
            onClick={() => onMonthChange(subMonths(month, 1))}
          >
            <ChevronLeft />
          </Button>
          <span className="min-w-36 text-center text-sm font-semibold">
            {format(month, 'MMMM yyyy')}
          </span>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Next month"
            onClick={() => onMonthChange(addMonths(month, 1))}
          >
            <ChevronRight />
          </Button>
        </div>
        <div className="flex items-center gap-2">
          {loading && <span className="text-xs text-muted-foreground">Loading…</span>}
          <Button size="xs" variant="outline" onClick={() => onMonthChange(new Date())}>
            Today
          </Button>
          {selected && (
            <Button size="xs" variant="ghost" onClick={() => onSelect(null)}>
              Clear day
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-7 border-b bg-surface text-center text-[11px] font-medium text-muted-foreground">
        {WEEKDAYS.map(d => (
          <div key={d} className="py-1.5">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {days.map(d => {
          const key = format(d, 'yyyy-MM-dd');
          const list = byDay.get(key) ?? [];
          const outside = !isSameMonth(d, month);
          const isSelected = selected && isSameDay(d, selected);
          return (
            // a day is a cell, not a button: the chips inside it are buttons of their own, and a
            // button cannot live inside a button — the keyboard never reaches it and a screen
            // reader reads one control where there are several
            <div
              key={key}
              className={cn(
                'flex min-h-24 flex-col gap-0.5 border-r border-b p-1 last:border-r-0',
                outside && 'bg-muted/30',
                isSelected && 'bg-primary/5 ring-1 ring-primary/40 ring-inset'
              )}
            >
              <button
                type="button"
                onClick={() => onSelect(isSelected ? null : d)}
                aria-pressed={!!isSelected}
                aria-label={`${format(d, 'd MMMM yyyy')}, ${list.length} meeting${list.length === 1 ? '' : 's'}`}
                className={cn(
                  'self-start rounded-full px-1 text-[11px] font-semibold tabular hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                  outside && 'text-muted-foreground',
                  isToday(d) && 'bg-primary text-primary-foreground hover:bg-primary/90'
                )}
              >
                {format(d, 'd')}
              </button>
              {list.slice(0, 3).map(m => (
                <button
                  type="button"
                  key={m.id}
                  onClick={() => onOpen(m)}
                  title={`${m.title} — ${m.client.name}`}
                  className={cn(
                    'truncate rounded px-1 py-px text-left text-[11px] leading-tight focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                    m.status === 'DONE'
                      ? 'bg-success/12 text-success hover:bg-success/20'
                      : m.meeting?.approvalStatus === 'PENDING'
                        ? 'bg-warning/15 text-warning hover:bg-warning/25'
                        : 'bg-primary/10 text-primary hover:bg-primary/20'
                  )}
                >
                  {format(new Date(m.dueAt!), 'HH:mm')} {m.client.name}
                </button>
              ))}
              {list.length > 3 && (
                <button
                  type="button"
                  onClick={() => onSelect(d)}
                  className="px-1 text-left text-[11px] text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  +{list.length - 3} more
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
