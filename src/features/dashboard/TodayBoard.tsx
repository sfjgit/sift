// File: TodayBoard.tsx
// Path: src/features/dashboard/TodayBoard.tsx
//
// Dashboard › Today (25 Nov 2026): my own work across every client — what is overdue, what is due today,
// what comes in the next 7 days, and what I closed lately. Each lane scrolls inside itself, so the page
// stays one screen. ✓ closes a task right here. On a phone the lanes are a switch (Overdue · Today · Next)
// instead of side by side.

'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { addDays, format, isBefore, isToday, startOfDay } from 'date-fns';
import {
  AlarmClock,
  CalendarClock,
  CalendarDays,
  Check,
  CheckCircle2,
  ListTodo,
  Phone,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Skeleton } from '@/components/ui/skeleton';
import { clientsApi, meApi } from '@/lib/api/endpoints';
import type { ApiError } from '@/lib/api/client';
import { fullName } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { WorkTask } from '@/types/crm';

type Item = WorkTask & { client: { id: string; name: string } };
type LaneKey = 'overdue' | 'today' | 'next' | 'done';

const KIND_ICON = { TASK: ListTodo, CALL: Phone, MEETING: Users } as const;
const KIND_LABEL = { TASK: 'Task', CALL: 'Call', MEETING: 'Meeting' } as const;

const LANES: {
  key: LaneKey;
  label: string;
  icon: typeof AlarmClock;
  tone: string;
  bar: string;
  empty: string;
}[] = [
  {
    key: 'overdue',
    label: 'Overdue',
    icon: AlarmClock,
    tone: 'text-rose-700 dark:text-rose-300',
    bar: 'bg-rose-600',
    empty: 'Nothing overdue — nice.',
  },
  {
    key: 'today',
    label: 'Today',
    icon: CalendarClock,
    tone: 'text-amber-700 dark:text-amber-300',
    bar: 'bg-amber-500',
    empty: 'Nothing due today.',
  },
  {
    key: 'next',
    label: 'Next 7 days',
    icon: CalendarDays,
    tone: 'text-blue-700 dark:text-blue-300',
    bar: 'bg-blue-600',
    empty: 'Nothing planned for the week — no date? It sits here too.',
  },
  {
    key: 'done',
    label: 'Done lately',
    icon: CheckCircle2,
    tone: 'text-emerald-700 dark:text-emerald-300',
    bar: 'bg-emerald-600',
    empty: 'Close a task with ✓ and it lands here.',
  },
];

function laneOf(t: Item): Exclude<LaneKey, 'done'> {
  if (!t.dueAt) return 'next';
  const d = new Date(t.dueAt);
  if (isToday(d)) return 'today';
  return isBefore(d, startOfDay(new Date())) ? 'overdue' : 'next';
}

/** `enabled` false = not yet (Disha's dock waits for the page's own calls) */
export function useMyWork(enabled = true) {
  const open = useQuery({
    queryKey: ['me', 'work', 'open'],
    queryFn: () => meApi.work({ to: format(addDays(new Date(), 8), 'yyyy-MM-dd'), limit: 200 }),
    staleTime: 30_000,
    enabled,
  });
  const undated = useQuery({
    // tasks without a date aren't in the date window
    queryKey: ['me', 'work', 'open-all'],
    queryFn: () => meApi.work({ limit: 200 }),
    staleTime: 30_000,
    enabled,
  });
  const done = useQuery({
    queryKey: ['me', 'work', 'done'],
    queryFn: () => meApi.work({ done: true, limit: 30 }),
    staleTime: 30_000,
    enabled,
  });
  const lanes = useMemo(() => {
    const out: Record<LaneKey, Item[]> = {
      overdue: [],
      today: [],
      next: [],
      done: done.data ?? [],
    };
    const seen = new Set<string>();
    for (const t of [...(open.data ?? []), ...(undated.data ?? []).filter(t => !t.dueAt)]) {
      if (seen.has(t.id)) continue;
      seen.add(t.id);
      out[laneOf(t)].push(t);
    }
    return out;
  }, [open.data, undated.data, done.data]);
  return { lanes, loading: open.isLoading || done.isLoading };
}

function TaskRow({ t, lane, onDone }: { t: Item; lane: LaneKey; onDone?: () => void }) {
  const Icon = KIND_ICON[t.kind];
  return (
    <li className="group flex items-start gap-2.5 rounded-lg border bg-card px-2.5 py-2 shadow-xs transition-colors hover:border-primary/40">
      <span
        className={cn(
          'mt-0.5 grid size-7 shrink-0 place-items-center rounded-md',
          lane === 'overdue'
            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
            : lane === 'today'
              ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
              : lane === 'done'
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                : 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
        )}
        title={KIND_LABEL[t.kind]}
      >
        <Icon className="size-3.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            'block truncate text-[13.5px] font-medium',
            lane === 'done' && 'text-muted-foreground line-through'
          )}
        >
          {t.title}
        </span>
        <span className="flex min-w-0 items-center gap-1.5 text-[12px] text-muted-foreground">
          <Link
            href={`/clients/${t.client.id}`}
            className="truncate font-medium text-foreground/80 hover:text-primary"
          >
            {t.client.name}
          </Link>
          {t.spoc && <span className="truncate">· {fullName(t.spoc)}</span>}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <span className="text-[11.5px] whitespace-nowrap text-muted-foreground tabular">
          {lane === 'done'
            ? t.closedAt && format(new Date(t.closedAt), 'd MMM')
            : t.dueAt
              ? isToday(new Date(t.dueAt))
                ? format(new Date(t.dueAt), 'h:mm a')
                : format(new Date(t.dueAt), 'd MMM')
              : 'no date'}
        </span>
        {onDone && (
          <button
            type="button"
            onClick={onDone}
            className="grid size-6 place-items-center rounded-md border text-muted-foreground transition-colors hover:border-emerald-600 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-emerald-950"
            title="Mark done"
            aria-label={`Mark “${t.title}” done`}
          >
            <Check className="size-3.5" />
          </button>
        )}
      </span>
    </li>
  );
}

export function TodayBoard({ phone }: { phone: boolean }) {
  const qc = useQueryClient();
  const { lanes, loading } = useMyWork();
  const [lane, setLane] = useState<LaneKey>('today');

  const markDone = async (t: Item) => {
    try {
      await clientsApi.updateTask(t.client.id, t.id, { status: 'DONE' });
      toast.success('Done ✓');
      await qc.invalidateQueries({ queryKey: ['me', 'work'] });
    } catch (e) {
      toast.error((e as ApiError).message);
    }
  };

  const laneBox = (l: (typeof LANES)[number]) => (
    <section
      key={l.key}
      className="flex min-h-0 flex-col overflow-hidden rounded-xl border bg-surface/60"
    >
      <header className="flex items-center gap-2 border-b bg-card px-3 py-2">
        <span className={cn('h-4 w-1 rounded-full', l.bar)} aria-hidden />
        <l.icon className={cn('size-4', l.tone)} />
        <h3 className={cn('text-[13.5px] font-bold', l.tone)}>{l.label}</h3>
        <span className="ml-auto rounded-full bg-muted px-2 text-[12px] font-semibold tabular">
          {lanes[l.key].length}
        </span>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {loading ? (
          <div className="space-y-2">
            {[0, 1, 2].map(i => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : lanes[l.key].length ? (
          <ul className="space-y-1.5">
            {lanes[l.key].map(t => (
              <TaskRow
                key={t.id}
                t={t}
                lane={l.key}
                onDone={l.key === 'done' ? undefined : () => void markDone(t)}
              />
            ))}
          </ul>
        ) : (
          <p className="px-2 py-6 text-center text-[13px] text-muted-foreground">{l.empty}</p>
        )}
      </div>
    </section>
  );

  if (phone) {
    const current = LANES.find(l => l.key === lane)!;
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        {/* the lanes as a switch — counts on each */}
        <div className="grid grid-cols-4 gap-1 rounded-xl bg-muted p-1">
          {LANES.map(l => (
            <button
              key={l.key}
              type="button"
              onClick={() => setLane(l.key)}
              className={cn(
                'flex flex-col items-center rounded-lg py-1.5 text-[11.5px] font-semibold transition-colors',
                lane === l.key ? 'bg-card shadow-sm ' + l.tone : 'text-muted-foreground'
              )}
            >
              <span className="text-[16px] leading-5 tabular">{lanes[l.key].length}</span>
              {l.key === 'next' ? 'Next' : l.key === 'done' ? 'Done' : l.label}
            </button>
          ))}
        </div>
        {laneBox(current)}
      </div>
    );
  }

  return (
    <div className="grid min-h-0 flex-1 grid-cols-2 gap-3 xl:grid-cols-4">{LANES.map(laneBox)}</div>
  );
}
