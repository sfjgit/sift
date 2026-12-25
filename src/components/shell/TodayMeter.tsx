// File: TodayMeter.tsx
// Path: src/components/shell/TodayMeter.tsx
//
// Top bar: "Today" — a ring that fills as you log work (calls, comments, emails, meetings booked,
// tasks done), toward a daily goal of 20. It counts the same records SPOC Activity and Sales review
// read, so what grows here is what your lead sees. Bumps (+1) the moment `celebrate()` fires.
// Only for people who log work (client_notes.create).

'use client';

import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, CheckCheck, Flame, Mail, MessageSquareText, Phone } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { usePermissions } from '@/features/auth/usePermissions';
import { meApi } from '@/lib/api/endpoints';
import { cn } from '@/lib/utils';

const GOAL = 20;
const KEY = ['me', 'today'];

export function TodayMeter() {
  const { can } = usePermissions();
  const show = can('client_notes.create');
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: KEY,
    queryFn: meApi.today,
    enabled: show,
    refetchInterval: 5 * 60_000,
    staleTime: 30_000,
  });
  const [bump, setBump] = useState(0);

  // a save anywhere → recount now
  useEffect(() => {
    const on = () => {
      // the save has just committed; give the list queries a beat, then recount
      setTimeout(() => void qc.invalidateQueries({ queryKey: KEY }), 400);
    };
    window.addEventListener('sift:worked', on);
    return () => window.removeEventListener('sift:worked', on);
  }, [qc]);

  const total = q.data?.total ?? 0;
  // the count went up → pop the ring once (adjusting state on a changed value, during render)
  const [seen, setSeen] = useState<number | null>(null);
  if (q.data && seen !== total) {
    if (seen !== null && total > seen) setBump(bump + 1);
    setSeen(total);
  }

  if (!show || !q.data) return null;
  const d = q.data;
  const pct = Math.min(1, total / GOAL);
  const R = 11;
  const C = 2 * Math.PI * R;
  const reached = total >= GOAL;

  const rows = [
    { icon: Phone, label: 'Calls logged', n: d.calls, tone: 'text-emerald-500' },
    { icon: MessageSquareText, label: 'Comments', n: d.comments, tone: 'text-indigo-500' },
    { icon: Mail, label: 'Emails marked', n: d.emails, tone: 'text-sky-500' },
    { icon: CalendarClock, label: 'Meetings booked', n: d.meetings, tone: 'text-amber-500' },
    { icon: CheckCheck, label: 'Tasks done', n: d.tasksDone, tone: 'text-teal-500' },
  ];

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Today: ${total} of ${GOAL} actions logged`}
          className="relative inline-flex h-8 items-center gap-1.5 rounded-full border bg-card pr-2.5 pl-1 text-[13px] font-semibold tabular transition-colors hover:bg-muted"
        >
          <span key={bump} className={cn('relative inline-flex', bump > 0 && 'animate-today-bump')}>
            <svg width="26" height="26" viewBox="0 0 26 26" className="-rotate-90">
              <circle cx="13" cy="13" r={R} fill="none" strokeWidth="3" className="stroke-muted" />
              <circle
                cx="13"
                cy="13"
                r={R}
                fill="none"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={C}
                strokeDashoffset={C * (1 - pct)}
                className={cn(
                  'transition-[stroke-dashoffset] duration-700 ease-out',
                  reached ? 'stroke-amber-500' : 'stroke-primary'
                )}
              />
            </svg>
            {reached && (
              <Flame className="absolute inset-0 m-auto size-3 fill-amber-400 text-amber-500" />
            )}
          </span>
          <span>{total}</span>
          <span className="hidden font-normal text-muted-foreground lg:inline">today</span>
          {bump > 0 && (
            <span
              key={`p${bump}`}
              className="pointer-events-none absolute -top-2 right-1 animate-today-plus text-xs font-bold text-primary"
            >
              +1
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-3">
        <p className="text-sm font-semibold">
          {reached ? 'Goal reached — great day!' : `Today: ${total} of ${GOAL}`}
        </p>
        <p className="mb-2 text-xs text-muted-foreground">
          What you logged since midnight. These are the same numbers your lead sees on SPOC
          Activity.
        </p>
        <div className="mb-3 h-2 overflow-hidden rounded-full bg-muted">
          <div
            className={cn(
              'h-full rounded-full transition-[width] duration-700 ease-out',
              reached ? 'bg-amber-500' : 'bg-primary'
            )}
            style={{ width: `${pct * 100}%` }}
          />
        </div>
        <ul className="space-y-1.5">
          {rows.map(r => (
            <li key={r.label} className="flex items-center gap-2 text-[13px]">
              <r.icon className={cn('size-3.5', r.tone)} />
              <span className="flex-1">{r.label}</span>
              <span className="font-semibold tabular">{r.n}</span>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
